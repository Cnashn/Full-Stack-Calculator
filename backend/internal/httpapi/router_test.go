package httpapi

import (
	"bytes"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/Cnashn/Full-Stack-Calculator/backend/internal/calculator"
)

var testStatic = fstest.MapFS{
	"index.html":    {Data: []byte("<p>calculator</p>")},
	"assets/app.js": {Data: []byte("console.log(1)")},
}

func newTestRouter() http.Handler {
	return NewRouter(slog.New(slog.NewTextHandler(io.Discard, nil)), testStatic)
}

func serve(handler http.Handler, method, path, body string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	return rec
}

func errorCode(t *testing.T, rec *httptest.ResponseRecorder) string {
	t.Helper()
	var body errorResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("response is not an error JSON: %s", rec.Body)
	}
	return body.Error.Code
}

func TestOperationEndpoints(t *testing.T) {
	tests := []struct {
		path       string
		body       string
		wantStatus int
		wantResult string
		wantCode   string
	}{
		{path: "/api/v1/add", body: `{"a":"0.1","b":"0.2"}`, wantStatus: 200, wantResult: "0.3"},
		{path: "/api/v1/subtract", body: `{"a":"10","b":"4"}`, wantStatus: 200, wantResult: "6"},
		{path: "/api/v1/multiply", body: `{"a":"2.5","b":"4"}`, wantStatus: 200, wantResult: "10"},
		{path: "/api/v1/divide", body: `{"a":"10","b":"4"}`, wantStatus: 200, wantResult: "2.5"},
		{path: "/api/v1/power", body: `{"a":"2","b":"10"}`, wantStatus: 200, wantResult: "1024"},
		{path: "/api/v1/sqrt", body: `{"a":"9"}`, wantStatus: 200, wantResult: "3"},
		{path: "/api/v1/percent", body: `{"a":"50"}`, wantStatus: 200, wantResult: "0.5"},

		{path: "/api/v1/divide", body: `{"a":"1","b":"0"}`, wantStatus: 422, wantCode: "DIVISION_BY_ZERO"},
		{path: "/api/v1/sqrt", body: `{"a":"-4"}`, wantStatus: 422, wantCode: "NEGATIVE_SQRT"},
		{path: "/api/v1/power", body: `{"a":"2","b":"0.5"}`, wantStatus: 422, wantCode: "EXPONENT_NOT_INTEGER"},
		{path: "/api/v1/power", body: `{"a":"9","b":"999999999"}`, wantStatus: 422, wantCode: "EXPONENT_TOO_LARGE"},
		{path: "/api/v1/power", body: `{"a":"0","b":"-1"}`, wantStatus: 422, wantCode: "ZERO_TO_NEGATIVE_POWER"},
		{path: "/api/v1/power", body: `{"a":"99","b":"1000"}`, wantStatus: 422, wantCode: "RESULT_TOO_LONG"},

		{path: "/api/v1/add", body: `{"a":"1"}`, wantStatus: 400, wantCode: "MISSING_OPERAND"},
		{path: "/api/v1/sqrt", body: `{"a":"9","b":"1"}`, wantStatus: 400, wantCode: "UNEXPECTED_OPERAND"},
		{path: "/api/v1/add", body: `{"a":"abc","b":"1"}`, wantStatus: 400, wantCode: "INVALID_OPERAND"},
	}
	router := newTestRouter()
	for _, tt := range tests {
		t.Run(tt.path+" "+tt.body, func(t *testing.T) {
			rec := serve(router, http.MethodPost, tt.path, tt.body)

			assertStatus(t, rec, tt.wantStatus)
			if tt.wantCode != "" {
				if got := errorCode(t, rec); got != tt.wantCode {
					t.Errorf("code = %s, want %s", got, tt.wantCode)
				}
				return
			}
			assertBody(t, rec, `{"result":"`+tt.wantResult+`"}`)
		})
	}
}

func TestEveryRegisteredOperationHasAnEndpoint(t *testing.T) {
	router := newTestRouter()
	for _, op := range calculator.Operations() {
		rec := serve(router, http.MethodPost, apiPrefix+op.Name, `{}`)
		if got := errorCode(t, rec); got != "MISSING_OPERAND" {
			t.Errorf("%s: code = %s, want MISSING_OPERAND (route not wired?)", op.Name, got)
		}

		rec = serve(router, http.MethodGet, apiPrefix+op.Name, "")
		if rec.Code != http.StatusMethodNotAllowed || rec.Header().Get("Allow") != http.MethodPost {
			t.Errorf("%s: GET = %d with Allow %q, want 405 with Allow POST", op.Name, rec.Code, rec.Header().Get("Allow"))
		}
	}
}

func TestWrongMethodReturnsJSON405(t *testing.T) {
	router := newTestRouter()
	for _, method := range []string{http.MethodGet, http.MethodPut, http.MethodDelete} {
		rec := serve(router, method, "/api/v1/add", "")

		assertStatus(t, rec, http.StatusMethodNotAllowed)
		if got := rec.Header().Get("Allow"); got != http.MethodPost {
			t.Errorf("%s: Allow = %q, want POST", method, got)
		}
		if got := errorCode(t, rec); got != "METHOD_NOT_ALLOWED" {
			t.Errorf("%s: code = %s, want METHOD_NOT_ALLOWED", method, got)
		}
	}
}

func TestUnknownAPIPathReturnsJSON404(t *testing.T) {
	router := newTestRouter()
	for _, path := range []string{"/api/v1/modulo", "/api/v1/ADD", "/api/v1/add/", "/api/v2/add", "/api/", "/api"} {
		rec := serve(router, http.MethodPost, path, `{"a":"1","b":"2"}`)

		assertStatus(t, rec, http.StatusNotFound)
		if got := errorCode(t, rec); got != "NOT_FOUND" {
			t.Errorf("%s: code = %s, want NOT_FOUND", path, got)
		}
	}
}

func TestHealth(t *testing.T) {
	rec := serve(newTestRouter(), http.MethodGet, "/healthz", "")

	assertStatus(t, rec, http.StatusOK)
	assertBody(t, rec, `{"status":"ok"}`)
}

func TestUnexpectedCalculatorErrorIsLoggedButNotLeaked(t *testing.T) {
	var logs bytes.Buffer
	logger := slog.New(slog.NewTextHandler(&logs, nil))
	handler := operationHandler(calculator.Operation{Name: "broken"}, logger)

	rec := serve(handler, http.MethodPost, "/", `{}`)

	assertStatus(t, rec, http.StatusInternalServerError)
	assertBody(t, rec, `{"error":{"code":"INTERNAL_ERROR","message":"something went wrong"}}`)
	if !strings.Contains(logs.String(), "operation is not defined") {
		t.Errorf("expected the real error in logs, got: %s", logs.String())
	}
}
