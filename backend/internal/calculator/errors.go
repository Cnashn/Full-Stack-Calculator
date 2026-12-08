package calculator

import "errors"

var (
	ErrInvalidOperand      = errors.New("operand must be a plain decimal number like 12, -3 or 0.5")
	ErrOperandTooLong      = errors.New("operand is too long")
	ErrUndefinedOperation  = errors.New("operation is not defined")
	ErrWrongArity          = errors.New("wrong number of operands")
	ErrDivisionByZero      = errors.New("division by zero")
	ErrNegativeSqrt        = errors.New("square root of a negative number")
	ErrExponentNotInteger  = errors.New("exponent must be an integer")
	ErrExponentTooLarge    = errors.New("exponent is too large")
	ErrZeroToNegativePower = errors.New("zero cannot be raised to a negative power")
	ErrResultTooLong       = errors.New("result has too many digits")
)
