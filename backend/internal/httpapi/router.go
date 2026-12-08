package httpapi

import (
	"io/fs"
	"log/slog"
	"net/http"
	"strings"

	"github.com/Cnashn/Full-Stack-Calculator/backend/internal/calculator"
)

const apiPrefix = "/api/v1/"

func NewRouter(logger *slog.Logger, static fs.FS) http.Handler {
	mux := http.NewServeMux()
	for _, op := range calculator.Operations() {
		path := apiPrefix + op.Name
		mux.Handle("POST "+path, operationHandler(op, logger))
		mux.Handle(path, methodNotAllowed(http.MethodPost))
	}
	mux.HandleFunc("/api/", notFound)
	mux.HandleFunc("/api", notFound)
	mux.HandleFunc("GET /healthz", health)
	mux.Handle("/", staticFiles(static))

	return securityHeaders(logRequests(logger, recoverPanics(logger, mux)))
}

func staticFiles(static fs.FS) http.Handler {
	files := http.FileServerFS(static)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			w.Header().Set("Allow", "GET, HEAD")
			http.Error(w, http.StatusText(http.StatusMethodNotAllowed), http.StatusMethodNotAllowed)
			return
		}
		if r.URL.Path != "/" && strings.HasSuffix(r.URL.Path, "/") {
			http.NotFound(w, r)
			return
		}
		files.ServeHTTP(w, r)
	})
}
