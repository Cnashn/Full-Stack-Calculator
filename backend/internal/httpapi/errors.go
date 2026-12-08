package httpapi

import (
	"errors"
	"fmt"
	"net/http"

	"github.com/Cnashn/Full-Stack-Calculator/backend/internal/calculator"
)

type apiError struct {
	Status  int
	Code    string
	Message string
}

func newAPIError(status int, code, message string) *apiError {
	return &apiError{Status: status, Code: code, Message: message}
}

func errInternal() *apiError {
	return newAPIError(http.StatusInternalServerError, "INTERNAL_ERROR", "something went wrong")
}

var domainErrors = []struct {
	err     error
	status  int
	code    string
	message string
}{
	{calculator.ErrInvalidOperand, http.StatusBadRequest, "INVALID_OPERAND", "operand must be a plain decimal number like 12, -3 or 0.5"},
	{calculator.ErrOperandTooLong, http.StatusBadRequest, "OPERAND_TOO_LONG", fmt.Sprintf("operand must be at most %d characters", calculator.MaxOperandLength)},
	{calculator.ErrDivisionByZero, http.StatusUnprocessableEntity, "DIVISION_BY_ZERO", "cannot divide by zero"},
	{calculator.ErrNegativeSqrt, http.StatusUnprocessableEntity, "NEGATIVE_SQRT", "cannot take the square root of a negative number"},
	{calculator.ErrExponentNotInteger, http.StatusUnprocessableEntity, "EXPONENT_NOT_INTEGER", "exponent must be a whole number"},
	{calculator.ErrExponentTooLarge, http.StatusUnprocessableEntity, "EXPONENT_TOO_LARGE", fmt.Sprintf("exponent must be between -%d and %d", calculator.MaxExponent, calculator.MaxExponent)},
	{calculator.ErrZeroToNegativePower, http.StatusUnprocessableEntity, "ZERO_TO_NEGATIVE_POWER", "cannot raise zero to a negative power"},
	{calculator.ErrResultTooLong, http.StatusUnprocessableEntity, "RESULT_TOO_LONG", fmt.Sprintf("result has more than %d digits", calculator.MaxResultDigits)},
}

func fromDomainError(err error) (*apiError, bool) {
	for _, d := range domainErrors {
		if errors.Is(err, d.err) {
			return newAPIError(d.status, d.code, d.message), true
		}
	}
	return errInternal(), false
}
