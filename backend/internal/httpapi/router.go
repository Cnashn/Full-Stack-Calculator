package httpapi

import (
	"log/slog"
	"net/http"

	"github.com/Cnashn/Full-Stack-Calculator/backend/internal/calculator"
)

const apiPrefix = "/api/v1/"

func NewRouter(logger *slog.Logger) http.Handler {
	mux := http.NewServeMux()
	for _, op := range calculator.Operations() {
		path := apiPrefix + op.Name
		mux.Handle("POST "+path, operationHandler(op, logger))
		mux.Handle(path, methodNotAllowed(http.MethodPost))
	}
	mux.HandleFunc("/api/", notFound)
	mux.HandleFunc("/api", notFound)
	mux.HandleFunc("GET /healthz", health)

	return securityHeaders(logRequests(logger, recoverPanics(logger, mux)))
}
