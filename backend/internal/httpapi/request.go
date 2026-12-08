package httpapi

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime"
	"net/http"
	"strings"

	"github.com/Cnashn/Full-Stack-Calculator/backend/internal/calculator"
	"github.com/shopspring/decimal"
)

const maxBodyBytes = 1 << 10

type operandsRequest struct {
	A *string `json:"a"`
	B *string `json:"b"`
}

func readOperands(w http.ResponseWriter, r *http.Request, arity int) ([]decimal.Decimal, *apiError) {
	if apiErr := requireJSON(r); apiErr != nil {
		return nil, apiErr
	}
	var req operandsRequest
	if apiErr := decodeBody(w, r, &req); apiErr != nil {
		return nil, apiErr
	}
	return req.operands(arity)
}

func requireJSON(r *http.Request) *apiError {
	mediaType, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if err != nil || mediaType != "application/json" {
		return newAPIError(http.StatusUnsupportedMediaType, "UNSUPPORTED_MEDIA_TYPE", "Content-Type must be application/json")
	}
	return nil
}

func decodeBody(w http.ResponseWriter, r *http.Request, dst any) *apiError {
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBodyBytes))
	dec.DisallowUnknownFields()
	if err := dec.Decode(dst); err != nil {
		return fromDecodeError(err)
	}
	err := dec.Decode(&struct{}{})
	var maxBytesErr *http.MaxBytesError
	if errors.As(err, &maxBytesErr) {
		return fromDecodeError(err)
	}
	if !errors.Is(err, io.EOF) {
		return newAPIError(http.StatusBadRequest, "INVALID_JSON", "request body must contain a single JSON object")
	}
	return nil
}

func fromDecodeError(err error) *apiError {
	var maxBytesErr *http.MaxBytesError
	var typeErr *json.UnmarshalTypeError
	switch {
	case errors.As(err, &maxBytesErr):
		return newAPIError(http.StatusRequestEntityTooLarge, "BODY_TOO_LARGE", fmt.Sprintf("request body must be at most %d bytes", maxBodyBytes))
	case errors.Is(err, io.EOF):
		return newAPIError(http.StatusBadRequest, "INVALID_JSON", "request body is empty")
	case errors.As(err, &typeErr) && typeErr.Field != "":
		return newAPIError(http.StatusBadRequest, "INVALID_JSON", fmt.Sprintf("field %q must be a string, e.g. \"12.5\"", typeErr.Field))
	case strings.HasPrefix(err.Error(), "json: unknown field "):
		return newAPIError(http.StatusBadRequest, "INVALID_JSON", "unknown field "+strings.TrimPrefix(err.Error(), "json: unknown field "))
	default:
		return newAPIError(http.StatusBadRequest, "INVALID_JSON", "request body must be a JSON object like {\"a\":\"1\",\"b\":\"2\"}")
	}
}

func (req operandsRequest) operands(arity int) ([]decimal.Decimal, *apiError) {
	fields := []struct {
		name  string
		value *string
	}{{"a", req.A}, {"b", req.B}}

	operands := make([]decimal.Decimal, 0, arity)
	for i, f := range fields {
		if i >= arity {
			if f.value != nil {
				return nil, newAPIError(http.StatusBadRequest, "UNEXPECTED_OPERAND", fmt.Sprintf("field %q is not used by this operation", f.name))
			}
			continue
		}
		if f.value == nil {
			return nil, newAPIError(http.StatusBadRequest, "MISSING_OPERAND", fmt.Sprintf("field %q is required", f.name))
		}
		d, err := calculator.ParseOperand(*f.value)
		if err != nil {
			apiErr, _ := fromDomainError(err)
			apiErr.Message = fmt.Sprintf("field %q: %s", f.name, apiErr.Message)
			return nil, apiErr
		}
		operands = append(operands, d)
	}
	return operands, nil
}
