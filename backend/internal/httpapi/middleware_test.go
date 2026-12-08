package httpapi

import (
	"bytes"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func bufferLogger() (*slog.Logger, *bytes.Buffer) {
	var buf bytes.Buffer
	return slog.New(slog.NewTextHandler(&buf, nil)), &buf
}

func TestSecurityHeadersOnEveryResponse(t *testing.T) {
	router := newTestRouter()
	for _, path := range []string{"/healthz", "/api/v1/missing"} {
		rec := serve(router, http.MethodGet, path, "")
		want := map[string]string{
			"X-Content-Type-Options":  "nosniff",
			"Referrer-Policy":         "no-referrer",
			"Content-Security-Policy": "default-src 'self'; frame-ancestors 'none'",
		}
		for header, value := range want {
			if got := rec.Header().Get(header); got != value {
				t.Errorf("%s: %s = %q, want %q", path, header, got, value)
			}
		}
	}
}

func TestLogRequestsRecordsStatusAndNeverTheBody(t *testing.T) {
	logger, logs := bufferLogger()
	router := NewRouter(logger, testStatic)

	serve(router, http.MethodPost, "/api/v1/divide", `{"a":"424242","b":"0"}`)

	line := logs.String()
	for _, want := range []string{"method=POST", "path=/api/v1/divide", "status=422", "duration_ms="} {
		if !strings.Contains(line, want) {
			t.Errorf("log %q does not contain %q", line, want)
		}
	}
	if strings.Contains(line, "424242") {
		t.Errorf("log leaks the request body: %s", line)
	}
}

func TestLogRequestsDefaultsToStatus200(t *testing.T) {
	logger, logs := bufferLogger()
	handler := logRequests(logger, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = io.WriteString(w, "ok")
	}))

	handler.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, "/", nil))

	if !strings.Contains(logs.String(), "status=200") {
		t.Errorf("log = %s, want status=200", logs)
	}
}

func TestRecoverPanicsReturnsJSON500AndLogsIt(t *testing.T) {
	logger, logs := bufferLogger()
	panicking := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		panic("boom")
	})
	handler := securityHeaders(logRequests(logger, recoverPanics(logger, panicking)))

	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/api/v1/add", nil))

	assertStatus(t, rec, http.StatusInternalServerError)
	assertBody(t, rec, `{"error":{"code":"INTERNAL_ERROR","message":"something went wrong"}}`)
	if got := rec.Header().Get("X-Content-Type-Options"); got != "nosniff" {
		t.Errorf("security headers lost on panic: X-Content-Type-Options = %q", got)
	}
	for _, want := range []string{"panic=boom", "stack=", "status=500"} {
		if !strings.Contains(logs.String(), want) {
			t.Errorf("log %q does not contain %q", logs, want)
		}
	}
}

func TestRecoverPanicsLetsErrAbortHandlerThrough(t *testing.T) {
	logger, _ := bufferLogger()
	handler := recoverPanics(logger, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		panic(http.ErrAbortHandler)
	}))

	defer func() {
		if v := recover(); v != http.ErrAbortHandler {
			t.Errorf("recovered %v, want http.ErrAbortHandler to be re-panicked", v)
		}
	}()
	handler.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, "/", nil))
}

func TestStatusRecorderKeepsResponseControllerWorking(t *testing.T) {
	rec := httptest.NewRecorder()
	wrapped := &statusRecorder{ResponseWriter: rec, status: http.StatusOK}

	if err := http.NewResponseController(wrapped).Flush(); err != nil {
		t.Fatalf("Flush through statusRecorder failed: %v", err)
	}
	if !rec.Flushed {
		t.Error("underlying writer was not flushed")
	}
}
