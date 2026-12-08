package httpapi

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestReadOperands(t *testing.T) {
	const binary, unary = 2, 1
	tests := []struct {
		name        string
		contentType string
		body        string
		arity       int
		want        []string
		wantStatus  int
		wantCode    string
	}{
		{name: "binary", body: `{"a":"10","b":"4"}`, arity: binary, want: []string{"10", "4"}},
		{name: "unary", body: `{"a":"9"}`, arity: unary, want: []string{"9"}},
		{name: "content type with charset", contentType: "application/json; charset=utf-8", body: `{"a":"9"}`, arity: unary, want: []string{"9"}},
		{name: "field order does not matter", body: `{"b":"4","a":"10"}`, arity: binary, want: []string{"10", "4"}},

		{name: "missing content type", contentType: "-", body: `{"a":"9"}`, arity: unary, wantStatus: 415, wantCode: "UNSUPPORTED_MEDIA_TYPE"},
		{name: "form content type, like plain curl -d", contentType: "application/x-www-form-urlencoded", body: `{"a":"9"}`, arity: unary, wantStatus: 415, wantCode: "UNSUPPORTED_MEDIA_TYPE"},

		{name: "body too large after a valid object", body: `{"a":"1"}` + strings.Repeat(" ", maxBodyBytes), arity: unary, wantStatus: 413, wantCode: "BODY_TOO_LARGE"},
		{name: "body too large", body: `{"a":"` + strings.Repeat("1", maxBodyBytes) + `"}`, arity: unary, wantStatus: 413, wantCode: "BODY_TOO_LARGE"},

		{name: "empty body", body: ``, arity: unary, wantStatus: 400, wantCode: "INVALID_JSON"},
		{name: "malformed JSON", body: `{"a":`, arity: unary, wantStatus: 400, wantCode: "INVALID_JSON"},
		{name: "JSON array", body: `["1","2"]`, arity: binary, wantStatus: 400, wantCode: "INVALID_JSON"},
		{name: "number instead of string", body: `{"a":10,"b":"4"}`, arity: binary, wantStatus: 400, wantCode: "INVALID_JSON"},
		{name: "unknown field", body: `{"a":"1","c":"2"}`, arity: unary, wantStatus: 400, wantCode: "INVALID_JSON"},
		{name: "trailing data after object", body: `{"a":"1"}{"a":"2"}`, arity: unary, wantStatus: 400, wantCode: "INVALID_JSON"},

		{name: "empty object", body: `{}`, arity: binary, wantStatus: 400, wantCode: "MISSING_OPERAND"},
		{name: "missing b", body: `{"a":"1"}`, arity: binary, wantStatus: 400, wantCode: "MISSING_OPERAND"},
		{name: "null a counts as missing", body: `{"a":null}`, arity: unary, wantStatus: 400, wantCode: "MISSING_OPERAND"},
		{name: "b sent to a unary operation", body: `{"a":"9","b":"2"}`, arity: unary, wantStatus: 400, wantCode: "UNEXPECTED_OPERAND"},
		{name: "empty string operand", body: `{"a":""}`, arity: unary, wantStatus: 400, wantCode: "INVALID_OPERAND"},
		{name: "invalid operand", body: `{"a":"1e5"}`, arity: unary, wantStatus: 400, wantCode: "INVALID_OPERAND"},
		{name: "operand too long", body: `{"a":"` + strings.Repeat("9", 65) + `"}`, arity: unary, wantStatus: 400, wantCode: "OPERAND_TOO_LONG"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPost, "/", strings.NewReader(tt.body))
			switch tt.contentType {
			case "":
				req.Header.Set("Content-Type", "application/json")
			case "-":
			default:
				req.Header.Set("Content-Type", tt.contentType)
			}

			got, apiErr := readOperands(httptest.NewRecorder(), req, tt.arity)

			if tt.wantCode != "" {
				if apiErr == nil || apiErr.Status != tt.wantStatus || apiErr.Code != tt.wantCode {
					t.Fatalf("error = %+v, want %d %s", apiErr, tt.wantStatus, tt.wantCode)
				}
				return
			}
			if apiErr != nil {
				t.Fatalf("unexpected error %+v", apiErr)
			}
			if len(got) != len(tt.want) {
				t.Fatalf("got %d operands, want %d", len(got), len(tt.want))
			}
			for i := range got {
				if got[i].String() != tt.want[i] {
					t.Errorf("operand %d = %s, want %s", i, got[i], tt.want[i])
				}
			}
		})
	}
}

func TestReadOperandsMessagesNameTheField(t *testing.T) {
	tests := []struct {
		body string
		want string
	}{
		{`{"a":"1","b":"x"}`, `field "b": operand must be a plain decimal number like 12, -3 or 0.5`},
		{`{"a":"1"}`, `field "b" is required`},
		{`{"a":1,"b":"2"}`, `field "a" must be a string, e.g. "12.5"`},
		{`{"a":"1","b":"2","c":"3"}`, `unknown field "c"`},
	}
	for _, tt := range tests {
		req := httptest.NewRequest(http.MethodPost, "/", strings.NewReader(tt.body))
		req.Header.Set("Content-Type", "application/json")
		_, apiErr := readOperands(httptest.NewRecorder(), req, 2)
		if apiErr == nil || apiErr.Message != tt.want {
			t.Errorf("body %s: message = %v, want %q", tt.body, apiErr, tt.want)
		}
	}
}
