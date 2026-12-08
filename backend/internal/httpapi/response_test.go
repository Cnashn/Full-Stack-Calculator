package httpapi

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestWriteJSON(t *testing.T) {
	rec := httptest.NewRecorder()
	writeJSON(rec, http.StatusOK, resultResponse{Result: "2.5"})

	assertStatus(t, rec, http.StatusOK)
	assertBody(t, rec, `{"result":"2.5"}`)
}

func TestWriteError(t *testing.T) {
	rec := httptest.NewRecorder()
	writeError(rec, newAPIError(http.StatusUnprocessableEntity, "DIVISION_BY_ZERO", "division by zero"))

	assertStatus(t, rec, http.StatusUnprocessableEntity)
	assertBody(t, rec, `{"error":{"code":"DIVISION_BY_ZERO","message":"division by zero"}}`)
}

func assertStatus(t *testing.T, rec *httptest.ResponseRecorder, want int) {
	t.Helper()
	if rec.Code != want {
		t.Errorf("status = %d, want %d (body %s)", rec.Code, want, rec.Body)
	}
	if got := rec.Header().Get("Content-Type"); got != "application/json" {
		t.Errorf("Content-Type = %q, want application/json", got)
	}
}

func assertBody(t *testing.T, rec *httptest.ResponseRecorder, want string) {
	t.Helper()
	if got := rec.Body.String(); got != want+"\n" {
		t.Errorf("body = %s, want %s", got, want)
	}
}
