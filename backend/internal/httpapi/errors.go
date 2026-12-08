package httpapi

import (
	"errors"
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

var errInternal = newAPIError(http.StatusInternalServerError, "INTERNAL_ERROR", "something went wrong")

var domainErrors = []struct {
	err    error
	status int
	code   string
}{
	{calculator.ErrInvalidOperand, http.StatusBadRequest, "INVALID_OPERAND"},
	{calculator.ErrOperandTooLong, http.StatusBadRequest, "OPERAND_TOO_LONG"},
	{calculator.ErrDivisionByZero, http.StatusUnprocessableEntity, "DIVISION_BY_ZERO"},
	{calculator.ErrNegativeSqrt, http.StatusUnprocessableEntity, "NEGATIVE_SQRT"},
	{calculator.ErrExponentNotInteger, http.StatusUnprocessableEntity, "EXPONENT_NOT_INTEGER"},
	{calculator.ErrExponentTooLarge, http.StatusUnprocessableEntity, "EXPONENT_TOO_LARGE"},
	{calculator.ErrZeroToNegativePower, http.StatusUnprocessableEntity, "ZERO_TO_NEGATIVE_POWER"},
	{calculator.ErrResultTooLong, http.StatusUnprocessableEntity, "RESULT_TOO_LONG"},
}

func fromDomainError(err error) (*apiError, bool) {
	for _, d := range domainErrors {
		if errors.Is(err, d.err) {
			return newAPIError(d.status, d.code, err.Error()), true
		}
	}
	return errInternal, false
}
