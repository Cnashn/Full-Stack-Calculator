package calculator

import (
	"regexp"

	"github.com/shopspring/decimal"
)

const MaxOperandLength = 64

var operandPattern = regexp.MustCompile(`^-?\d+(\.\d+)?$`)

func ParseOperand(raw string) (decimal.Decimal, error) {
	if len(raw) > MaxOperandLength {
		return decimal.Decimal{}, ErrOperandTooLong
	}
	if !operandPattern.MatchString(raw) {
		return decimal.Decimal{}, ErrInvalidOperand
	}
	return decimal.NewFromString(raw)
}
