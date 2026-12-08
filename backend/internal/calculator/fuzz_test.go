package calculator

import (
	"testing"

	"github.com/shopspring/decimal"
)

func FuzzOperationsNeverPanic(f *testing.F) {
	seeds := [][2]string{
		{"1", "0"}, {"0", "0"}, {"-1", "0.5"}, {"0", "-1"}, {"2", "1000"},
		{"99", "1000"}, {"0.0000000001", "-1000"}, {"-0", "-0"}, {"1e5", "2"}, {"", ""},
	}
	for _, s := range seeds {
		f.Add(s[0], s[1])
	}
	f.Fuzz(func(t *testing.T, rawA, rawB string) {
		a, errA := ParseOperand(rawA)
		b, errB := ParseOperand(rawB)
		if errA != nil || errB != nil {
			return
		}
		for _, op := range Operations() {
			result, err := op.Execute(operandsFor(op, a, b)...)
			if err == nil && digitCount(result) > MaxResultDigits {
				t.Errorf("%s(%s, %s) returned %d digits, limit is %d", op.Name, rawA, rawB, digitCount(result), MaxResultDigits)
			}
		}
	})
}

func operandsFor(op Operation, a, b decimal.Decimal) []decimal.Decimal {
	if op.Arity == 1 {
		return []decimal.Decimal{a}
	}
	return []decimal.Decimal{a, b}
}
