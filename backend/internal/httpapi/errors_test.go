package httpapi

import (
	"errors"
	"fmt"
	"net/http"
	"testing"

	"github.com/Cnashn/Full-Stack-Calculator/backend/internal/calculator"
)

func TestFromDomainErrorMapsEveryKnownError(t *testing.T) {
	tests := []struct {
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
	for _, tt := range tests {
		t.Run(tt.code, func(t *testing.T) {
			got, known := fromDomainError(fmt.Errorf("wrapped: %w", tt.err))
			if !known || got.Status != tt.status || got.Code != tt.code {
				t.Errorf("got (%d, %s, known=%v), want (%d, %s, known=true)", got.Status, got.Code, known, tt.status, tt.code)
			}
		})
	}
}

func TestFromDomainErrorHidesUnknownErrors(t *testing.T) {
	for _, err := range []error{calculator.ErrWrongArity, calculator.ErrUndefinedOperation, errors.New("database password is hunter2")} {
		got, known := fromDomainError(err)
		if known || got.Status != http.StatusInternalServerError || got.Message != "something went wrong" {
			t.Errorf("fromDomainError(%v) = %+v, known=%v; want generic 500", err, got, known)
		}
	}
}

func TestFromDomainErrorReturnsAFreshValueEveryTime(t *testing.T) {
	for _, err := range []error{errors.New("unknown"), calculator.ErrInvalidOperand} {
		first, _ := fromDomainError(err)
		original := first.Message
		first.Message = `field "a": ` + first.Message

		second, _ := fromDomainError(err)
		if second == first || second.Message != original {
			t.Errorf("fromDomainError(%v) shares state between calls: second message = %q, want %q", err, second.Message, original)
		}
	}
}
