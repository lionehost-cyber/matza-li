function validFoodBarcode(code) {
  if (!/^(?:\d{8}|\d{12,14})$/.test(code)) return false;
  let sum = 0;
  for (let i = code.length - 1; i >= 0; i--) {
    sum += Number(code[i]) * ((code.length - 1 - i) % 2 ? 3 : 1);
  }
  return sum % 10 === 0 && /[1-9]/.test(code);
}
