import pkg from 'ae-cvss-calculator';
const { Cvss3P1 } = pkg;

export function score(vector) {
  const c = new Cvss3P1(vector);
  const { base } = c.calculateScores();
  const rating = base >= 9 ? 'Critical' : base >= 7 ? 'High' : base >= 4 ? 'Medium' : base >= 0.1 ? 'Low' : 'None';
  return { vector, base, rating };
}
