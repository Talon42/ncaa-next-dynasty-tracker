export default function ProfileMetric({ label, value, type = "number" }) {
  return (
    <div className="profileMetric">
      <div className={`profileMetricValue${type === "text" ? " isText" : ""}`}>{value}</div>
      <div className="profileMetricLabel">{label}</div>
    </div>
  );
}
