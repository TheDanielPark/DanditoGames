/* Sine and cosine with plain arithmetic only, loaded before the physics. Browsers round the built-in ones
   differently in the last digit, and then the same shot could topple a castle on one phone and not on the other. */
{
  const TAU = Math.PI * 2, C = [1];
  for (let k = 1; k < 11; k++) C.push(-C[k - 1] / (2 * k * (2 * k + 1)));
  const sine = (x) => {
    x -= TAU * Math.round(x / TAU);
    if (x > Math.PI / 2) x = Math.PI - x; else if (x < -Math.PI / 2) x = -Math.PI - x;
    const q = x * x; let s = C[10];
    for (let k = 9; k >= 0; k--) s = s * q + C[k];
    return s * x;
  };
  Math.sin = sine; Math.cos = (x) => sine(x + Math.PI / 2);
}
