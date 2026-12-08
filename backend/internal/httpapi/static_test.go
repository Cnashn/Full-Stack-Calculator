package httpapi

import (
	"net/http"
	"strings"
	"testing"
)

func TestStaticFilesAreServed(t *testing.T) {
	tests := []struct {
		path       string
		wantStatus int
		wantBody   string
	}{
		{path: "/", wantStatus: 200, wantBody: "<p>calculator</p>"},
		{path: "/assets/app.js", wantStatus: 200, wantBody: "console.log(1)"},
		{path: "/missing.js", wantStatus: 404, wantBody: "404 page not found"},
		{path: "/assets/", wantStatus: 404, wantBody: "404 page not found"},
	}
	router := newTestRouter()
	for _, tt := range tests {
		t.Run(tt.path, func(t *testing.T) {
			rec := serve(router, http.MethodGet, tt.path, "")

			if rec.Code != tt.wantStatus {
				t.Errorf("status = %d, want %d", rec.Code, tt.wantStatus)
			}
			if !strings.Contains(rec.Body.String(), tt.wantBody) {
				t.Errorf("body = %q, want it to contain %q", rec.Body, tt.wantBody)
			}
		})
	}
}

func TestAPIPathsNeverFallBackToStaticFiles(t *testing.T) {
	router := newTestRouter()
	for _, path := range []string{"/api", "/api/", "/api/v1/missing", "/api/index.html"} {
		rec := serve(router, http.MethodGet, path, "")

		assertStatus(t, rec, http.StatusNotFound)
		if got := errorCode(t, rec); got != "NOT_FOUND" {
			t.Errorf("%s: code = %s, want NOT_FOUND", path, got)
		}
	}
}

func TestStaticFilesGetSecurityHeaders(t *testing.T) {
	rec := serve(newTestRouter(), http.MethodGet, "/", "")

	if got := rec.Header().Get("Content-Security-Policy"); got == "" {
		t.Error("Content-Security-Policy header missing on static file")
	}
}

func TestStaticFilesOnlyAllowGetAndHead(t *testing.T) {
	router := newTestRouter()
	if rec := serve(router, http.MethodHead, "/", ""); rec.Code != http.StatusOK {
		t.Errorf("HEAD / status = %d, want 200", rec.Code)
	}
	rec := serve(router, http.MethodPost, "/", "")

	if rec.Code != http.StatusMethodNotAllowed {
		t.Errorf("POST / status = %d, want 405", rec.Code)
	}
	if got := rec.Header().Get("Allow"); got != "GET, HEAD" {
		t.Errorf("Allow = %q, want %q", got, "GET, HEAD")
	}
}
