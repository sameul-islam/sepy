export function formatPrice(price: number) {
  return `৳ ${price.toLocaleString("en-BD")}`;
}

export const divisions = [
  "Barishal",
  "Chattogram",
  "Dhaka",
  "Khulna",
  "Mymensingh",
  "Rajshahi",
  "Rangpur",
  "Sylhet",
];
