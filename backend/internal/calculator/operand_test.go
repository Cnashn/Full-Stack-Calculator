package calculator

import (
	"errors"
	"strings"
	"testing"
)

func TestParseOperand(t *testing.T) {
	tests := []struct {
		raw     string
		want    string
		wantErr error
	}{
		{raw: "12", want: "12"},
		{raw: "-3", want: "-3"},
		{raw: "0.5", want: "0.5"},
		{raw: "00012", want: "12"},
		{raw: "-0", want: "0"},
		{raw: "", wantErr: ErrInvalidOperand},
		{raw: "+5", wantErr: ErrInvalidOperand},
		{raw: " 5", wantErr: ErrInvalidOperand},
		{raw: "5 ", wantErr: ErrInvalidOperand},
		{raw: "1e5", wantErr: ErrInvalidOperand},
		{raw: ".5", wantErr: ErrInvalidOperand},
		{raw: "5.", wantErr: ErrInvalidOperand},
		{raw: "1.2.3", wantErr: ErrInvalidOperand},
		{raw: "--1", wantErr: ErrInvalidOperand},
		{raw: "abc", wantErr: ErrInvalidOperand},
		{raw: "NaN", wantErr: ErrInvalidOperand},
		{raw: "١٢", wantErr: ErrInvalidOperand},
		{raw: strings.Repeat("9", MaxOperandLength), want: strings.Repeat("9", MaxOperandLength)},
		{raw: strings.Repeat("9", MaxOperandLength+1), wantErr: ErrOperandTooLong},
	}
	for _, tt := range tests {
		t.Run(tt.raw, func(t *testing.T) {
			got, err := ParseOperand(tt.raw)
			if !errors.Is(err, tt.wantErr) {
				t.Fatalf("ParseOperand(%q) error = %v, want %v", tt.raw, err, tt.wantErr)
			}
			if tt.wantErr == nil && got.String() != tt.want {
				t.Errorf("ParseOperand(%q) = %s, want %s", tt.raw, got, tt.want)
			}
		})
	}
}
