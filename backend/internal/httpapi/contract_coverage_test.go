package httpapi

import (
	"encoding/json"
	"os"
	"testing"
)

var transportErrorCodes = []string{"INVALID_JSON", "MISSING_OPERAND", "UNEXPECTED_OPERAND", "NOT_FOUND", "METHOD_NOT_ALLOWED"}

var codesNotInContract = map[string]string{
	"UNSUPPORTED_MEDIA_TYPE": "needs a non-JSON Content-Type",
	"BODY_TOO_LARGE":         "needs a body over 1 KiB",
	"INTERNAL_ERROR":         "only reachable through a bug",
}

func TestContractHasAnExampleForEveryClientErrorCode(t *testing.T) {
	raw, err := os.ReadFile("../../../contract/examples.json")
	if err != nil {
		t.Fatal(err)
	}
	var examples []struct {
		Response struct {
			Error struct{ Code string } `json:"error"`
		} `json:"response"`
	}
	if err := json.Unmarshal(raw, &examples); err != nil {
		t.Fatal(err)
	}
	covered := map[string]bool{}
	for _, ex := range examples {
		covered[ex.Response.Error.Code] = true
	}

	required := append([]string{}, transportErrorCodes...)
	for _, d := range domainErrors {
		required = append(required, d.code)
	}
	for _, code := range required {
		if _, excluded := codesNotInContract[code]; excluded {
			continue
		}
		if !covered[code] {
			t.Errorf("contract/examples.json has no example for %s", code)
		}
	}
}
