package cart

// Total is the sum of the prices, in cents.
func Total(prices ...int64) int64 {
	var sum int64
	for _, p := range prices {
		sum += p
	}
	return sum
}
