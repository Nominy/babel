export const DEFAULT_THRESHOLD = 65;
export const THRESHOLD_KEY = 'babel-eval-confidence-threshold';
export function validThreshold(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100;
}
export function reviewDecisions(snapshot, reply) {
  const threshold = validThreshold(reply.threshold) ? reply.threshold : DEFAULT_THRESHOLD;
  const choices = {}, rows = snapshot.questions.map(q => {
    const choice = reply.choices?.[q.metric], probabilities = reply.probabilities?.[q.metric];
    const labels = ['Yes', 'No', '__unresolved'];
    const valid = labels.includes(choice) && probabilities &&
      labels.every(k => Number.isFinite(probabilities[k]) && probabilities[k] >= 0 && probabilities[k] <= 1) &&
      Math.abs(labels.reduce((sum,k) => sum + probabilities[k], 0) - 1) < .002 &&
      probabilities[choice] >= Math.max(...labels.map(k => probabilities[k]));
    const confidence = valid ? probabilities[choice] * 100 : null;
    const human = !valid || choice === '__unresolved' || confidence < threshold;
    if (!human) choices[q.metric] = choice;
    return {...q, choice, confidence, human};
  });
  return {threshold, rows, choices, needsHuman:rows.some(q => q.human)};
}
