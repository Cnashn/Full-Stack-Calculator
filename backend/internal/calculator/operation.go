package calculator

import (
	"strings"

	"github.com/shopspring/decimal"
)

const (
	Precision       = 16
	MaxExponent     = 1000
	MaxResultDigits = 1000
)

type Operation struct {
	Name  string
	Arity int
	apply func(operands []decimal.Decimal) (decimal.Decimal, error)
}

func (op Operation) Execute(operands ...decimal.Decimal) (decimal.Decimal, error) {
	if op.apply == nil {
		return decimal.Decimal{}, ErrUndefinedOperation
	}
	if len(operands) != op.Arity {
		return decimal.Decimal{}, ErrWrongArity
	}
	result, err := op.apply(operands)
	if err != nil {
		return decimal.Decimal{}, err
	}
	if digitCount(result) > MaxResultDigits {
		return decimal.Decimal{}, ErrResultTooLong
	}
	return result, nil
}

func Operations() []Operation {
	return []Operation{
		{Name: "add", Arity: 2, apply: add},
		{Name: "subtract", Arity: 2, apply: subtract},
		{Name: "multiply", Arity: 2, apply: multiply},
		{Name: "divide", Arity: 2, apply: divide},
		{Name: "power", Arity: 2, apply: power},
		{Name: "sqrt", Arity: 1, apply: sqrt},
		{Name: "percent", Arity: 1, apply: percent},
	}
}

func digitCount(d decimal.Decimal) int {
	s := strings.TrimPrefix(d.String(), "-")
	return len(strings.Replace(s, ".", "", 1))
}
