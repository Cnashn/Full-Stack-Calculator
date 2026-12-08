package calculator

import "github.com/shopspring/decimal"

func add(o []decimal.Decimal) (decimal.Decimal, error) {
	return o[0].Add(o[1]), nil
}

func subtract(o []decimal.Decimal) (decimal.Decimal, error) {
	return o[0].Sub(o[1]), nil
}

func multiply(o []decimal.Decimal) (decimal.Decimal, error) {
	return o[0].Mul(o[1]), nil
}

func divide(o []decimal.Decimal) (decimal.Decimal, error) {
	if o[1].IsZero() {
		return decimal.Decimal{}, ErrDivisionByZero
	}
	quotientMagnitude := magnitude(o[0]) - magnitude(o[1]) - 1
	return o[0].DivRound(o[1], placesFor(quotientMagnitude)), nil
}

func power(o []decimal.Decimal) (decimal.Decimal, error) {
	base, exponent := o[0], o[1]
	if !exponent.IsInteger() {
		return decimal.Decimal{}, ErrExponentNotInteger
	}
	if exponent.Abs().GreaterThan(decimal.NewFromInt(MaxExponent)) {
		return decimal.Decimal{}, ErrExponentTooLarge
	}
	if exponent.IsZero() {
		return decimal.NewFromInt(1), nil
	}
	if base.IsZero() && exponent.IsNegative() {
		return decimal.Decimal{}, ErrZeroToNegativePower
	}
	return base.PowWithPrecision(exponent, Precision)
}

func sqrt(o []decimal.Decimal) (decimal.Decimal, error) {
	if o[0].IsNegative() {
		return decimal.Decimal{}, ErrNegativeSqrt
	}
	rootMagnitude := magnitude(o[0])/2 - 1
	return o[0].SqrtRound(placesFor(rootMagnitude))
}

func percent(o []decimal.Decimal) (decimal.Decimal, error) {
	return o[0].Shift(-2), nil
}

func magnitude(d decimal.Decimal) int32 {
	return int32(d.NumDigits()) + d.Exponent() - 1
}

// placesFor keeps Precision significant digits for results smaller than 1,
// so tiny results like 1/1e17 do not round to 0.
func placesFor(resultMagnitude int32) int32 {
	return max(Precision, Precision-1-resultMagnitude)
}
