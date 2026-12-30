export type FireInput = {
  monthlyIncome: number;
  yieldPct: number;
  dividendGrowthPct: number;
  monthlyContribution: number;
  startingPortfolio: number;
  totalReturnPct: number;
};

export type FireYear = {
  year: number;
  portfolio: number;
  annualIncome: number;
  contributed: number;
};

export type FireResult = {
  requiredPortfolio: number;
  yearsToGoal: number | null;
  reached: boolean;
  endingPortfolio: number;
  endingIncome: number;
  path: FireYear[];
};

export function runFire(input: FireInput): FireResult {
  const yieldRate = Math.max(input.yieldPct, 0.01) / 100;
  const required = (input.monthlyIncome * 12) / yieldRate;
  const monthlyReturn = Math.pow(1 + input.totalReturnPct / 100, 1 / 12) - 1;
  const growth = input.dividendGrowthPct / 100;

  let portfolio = Math.max(0, input.startingPortfolio);
  let contributed = portfolio;
  let currentYield = yieldRate;
  const path: FireYear[] = [
    {
      year: 0,
      portfolio,
      annualIncome: portfolio * currentYield,
      contributed,
    },
  ];

  let yearsToGoal: number | null = portfolio >= required ? 0 : null;
  const maxMonths = 60 * 12;

  for (let m = 1; m <= maxMonths; m++) {
    portfolio = portfolio * (1 + monthlyReturn) + input.monthlyContribution;
    contributed += input.monthlyContribution;
    if (m % 12 === 0) {
      currentYield *= 1 + growth;
      const year = m / 12;
      path.push({
        year,
        portfolio,
        annualIncome: portfolio * Math.min(currentYield, 0.2),
        contributed,
      });
      if (yearsToGoal === null && portfolio >= required) {
        yearsToGoal = year;
        // keep a few years past the goal for the income curve
        if (year >= (yearsToGoal ?? 0) + 8) break;
      }
      if (yearsToGoal !== null && year >= yearsToGoal + 8) break;
    } else if (yearsToGoal === null && portfolio >= required) {
      yearsToGoal = Math.round((m / 12) * 10) / 10;
    }
  }

  const last = path[path.length - 1];
  return {
    requiredPortfolio: required,
    yearsToGoal,
    reached: yearsToGoal !== null,
    endingPortfolio: last.portfolio,
    endingIncome: last.annualIncome,
    path,
  };
}
