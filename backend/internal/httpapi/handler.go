package httpapi

import (
	"log/slog"
	"net/http"

	"github.com/Cnashn/Full-Stack-Calculator/backend/internal/calculator"
)

func operationHandler(op calculator.Operation, logger *slog.Logger) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		operands, apiErr := readOperands(w, r, op.Arity)
		if apiErr != nil {
			writeError(w, apiErr)
			return
		}
		result, err := op.Execute(operands...)
		if err != nil {
			apiErr, known := fromDomainError(err)
			if !known {
				logger.ErrorContext(r.Context(), "unexpected calculator error", "operation", op.Name, "error", err)
			}
			writeError(w, apiErr)
			return
		}
		writeJSON(w, http.StatusOK, resultResponse{Result: result.String()})
	}
}

func methodNotAllowed(allow string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Allow", allow)
		writeError(w, newAPIError(http.StatusMethodNotAllowed, "METHOD_NOT_ALLOWED", "use "+allow+" for this endpoint"))
	}
}

func notFound(w http.ResponseWriter, r *http.Request) {
	writeError(w, newAPIError(http.StatusNotFound, "NOT_FOUND", "no such endpoint"))
}

func health(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}
