const short = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 })

export function axisAmount(value: number): string {
  return short.format(value)
}
