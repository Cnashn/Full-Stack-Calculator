package calculator

import (
	"errors"
	"strings"
	"testing"

	"github.com/shopspring/decimal"
)

func operation(t *testing.T, name string) Operation {
	t.Helper()
	for _, op := range Operations() {
		if op.Name == name {
			return op
		}
	}
	t.Fatalf("operation %q not registered", name)
	return Operation{}
}

func decimals(t *testing.T, raws ...string) []decimal.Decimal {
	t.Helper()
	out := make([]decimal.Decimal, len(raws))
	for i, raw := range raws {
		d, err := ParseOperand(raw)
		if err != nil {
			t.Fatalf("bad test operand %q: %v", raw, err)
		}
		out[i] = d
	}
	return out
}

func TestOperations(t *testing.T) {
	tests := []struct {
		name     string
		op       string
		operands []string
		want     string
		wantErr  error
	}{
		{name: "add integers", op: "add", operands: []string{"2", "3"}, want: "5"},
		{name: "add is exact for 0.1 + 0.2", op: "add", operands: []string{"0.1", "0.2"}, want: "0.3"},
		{name: "add negatives", op: "add", operands: []string{"-5", "2"}, want: "-3"},

		{name: "subtract", op: "subtract", operands: []string{"10", "4"}, want: "6"},
		{name: "subtract below zero", op: "subtract", operands: []string{"4", "10"}, want: "-6"},
		{name: "subtract to zero has no negative zero", op: "subtract", operands: []string{"-0.5", "-0.5"}, want: "0"},

		{name: "multiply", op: "multiply", operands: []string{"2.5", "4"}, want: "10"},
		{name: "multiply by zero", op: "multiply", operands: []string{"-7", "0"}, want: "0"},
		{name: "multiply is exact", op: "multiply", operands: []string{"0.1", "0.1"}, want: "0.01"},

		{name: "divide", op: "divide", operands: []string{"10", "4"}, want: "2.5"},
		{name: "divide 1/3 rounds to Precision", op: "divide", operands: []string{"1", "3"}, want: "0.3333333333333333"},
		{name: "divide 2/3 rounds half away from zero", op: "divide", operands: []string{"2", "3"}, want: "0.6666666666666667"},
		{name: "divide negative", op: "divide", operands: []string{"-1", "3"}, want: "-0.3333333333333333"},
		{name: "divide tiny result keeps significant digits", op: "divide", operands: []string{"1", "100000000000000000"}, want: "0.00000000000000001"},
		{name: "divide tiny result keeps Precision significant digits", op: "divide", operands: []string{"1", "300000000000000000000"}, want: "0.000000000000000000003333333333333333"},
		{name: "divide large result keeps Precision decimal places", op: "divide", operands: []string{"10000000000", "3"}, want: "3333333333.3333333333333333"},
		{name: "divide by zero", op: "divide", operands: []string{"1", "0"}, wantErr: ErrDivisionByZero},
		{name: "divide zero by zero", op: "divide", operands: []string{"0", "0"}, wantErr: ErrDivisionByZero},

		{name: "power", op: "power", operands: []string{"2", "10"}, want: "1024"},
		{name: "power is exact for positive integer exponents", op: "power", operands: []string{"0.1", "20"}, want: "0.00000000000000000001"},
		{name: "power negative exponent", op: "power", operands: []string{"2", "-2"}, want: "0.25"},
		{name: "power negative exponent rounds to Precision", op: "power", operands: []string{"3", "-1"}, want: "0.3333333333333333"},
		{name: "power negative base odd exponent", op: "power", operands: []string{"-2", "3"}, want: "-8"},
		{name: "power zero to zero is 1, like IEEE 754 pow", op: "power", operands: []string{"0", "0"}, want: "1"},
		{name: "power anything to zero is 1", op: "power", operands: []string{"-7.5", "0"}, want: "1"},
		{name: "power exponent at the limit", op: "power", operands: []string{"1", "1000"}, want: "1"},
		{name: "power zero to negative", op: "power", operands: []string{"0", "-1"}, wantErr: ErrZeroToNegativePower},
		{name: "power fractional exponent", op: "power", operands: []string{"4", "0.5"}, wantErr: ErrExponentNotInteger},
		{name: "power exponent over the limit", op: "power", operands: []string{"2", "1001"}, wantErr: ErrExponentTooLarge},
		{name: "power huge exponent", op: "power", operands: []string{"9", "999999999"}, wantErr: ErrExponentTooLarge},
		{name: "power tiny negative-exponent result keeps significant digits", op: "power", operands: []string{"3", "-40"}, want: "0.00000000000000000008225263339969959"},
		{name: "power result over the digit limit", op: "power", operands: []string{"99", "1000"}, wantErr: ErrResultTooLong},
		{name: "power tiny exact result over the digit limit", op: "power", operands: []string{"0.5", "1000"}, wantErr: ErrResultTooLong},

		{name: "sqrt perfect square", op: "sqrt", operands: []string{"9"}, want: "3"},
		{name: "sqrt of zero", op: "sqrt", operands: []string{"0"}, want: "0"},
		{name: "sqrt 2 rounds to Precision and trims trailing zeros", op: "sqrt", operands: []string{"2"}, want: "1.414213562373095"},
		{name: "sqrt of a fraction", op: "sqrt", operands: []string{"0.25"}, want: "0.5"},
		{name: "sqrt of tiny number keeps significant digits", op: "sqrt", operands: []string{"0.0000000000000000000000000000000000000002"}, want: "0.00000000000000000001414213562373095"},
		{name: "sqrt of large number", op: "sqrt", operands: []string{"1000000000000"}, want: "1000000"},
		{name: "sqrt of negative", op: "sqrt", operands: []string{"-1"}, wantErr: ErrNegativeSqrt},

		{name: "percent", op: "percent", operands: []string{"50"}, want: "0.5"},
		{name: "percent of fraction", op: "percent", operands: []string{"12.5"}, want: "0.125"},
		{name: "percent negative", op: "percent", operands: []string{"-3"}, want: "-0.03"},

		{name: "binary op with one operand", op: "add", operands: []string{"1"}, wantErr: ErrWrongArity},
		{name: "unary op with two operands", op: "sqrt", operands: []string{"4", "9"}, wantErr: ErrWrongArity},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := operation(t, tt.op).Execute(decimals(t, tt.operands...)...)
			if !errors.Is(err, tt.wantErr) {
				t.Fatalf("error = %v, want %v", err, tt.wantErr)
			}
			if tt.wantErr == nil && got.String() != tt.want {
				t.Errorf("got %s, want %s", got, tt.want)
			}
		})
	}
}

func TestDivideThenMultiplyKeepsRoundingVisible(t *testing.T) {
	third, err := operation(t, "divide").Execute(decimals(t, "1", "3")...)
	if err != nil {
		t.Fatal(err)
	}
	got, err := operation(t, "multiply").Execute(third, decimal.NewFromInt(3))
	if err != nil {
		t.Fatal(err)
	}
	if got.String() != "0.9999999999999999" {
		t.Errorf("1/3*3 = %s, want 0.9999999999999999", got)
	}
}

func TestOperationsAreUniqueAndComplete(t *testing.T) {
	want := []string{"add", "subtract", "multiply", "divide", "power", "sqrt", "percent"}
	seen := map[string]bool{}
	for _, op := range Operations() {
		if seen[op.Name] {
			t.Errorf("operation %q registered twice", op.Name)
		}
		seen[op.Name] = true
	}
	for _, name := range want {
		if !seen[name] {
			t.Errorf("operation %q missing", name)
		}
	}
	if len(seen) != len(want) {
		t.Errorf("got %d operations, want %d", len(seen), len(want))
	}
}

func TestResultDigitLimitCountsDigitsOnly(t *testing.T) {
	atLimit := strings.Repeat("9", MaxResultDigits)
	if digitCount(decimal.RequireFromString("-"+atLimit)) != MaxResultDigits {
		t.Error("sign must not count as a digit")
	}
	if digitCount(decimal.RequireFromString("0."+strings.Repeat("1", 5))) != 6 {
		t.Error("decimal point must not count as a digit")
	}
}

func TestZeroValueOperationReturnsErrorInsteadOfPanicking(t *testing.T) {
	_, err := Operation{}.Execute()
	if !errors.Is(err, ErrUndefinedOperation) {
		t.Errorf("error = %v, want %v", err, ErrUndefinedOperation)
	}
}
