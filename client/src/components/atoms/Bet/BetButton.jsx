import React from "react";

const BetButton = ({ title, odds, isSelected, onClick }) => (
  <button type="button" onClick={onClick} className={`derby-odds-btn ${isSelected ? "selected" : ""}`}>
    <span className="derby-odds-label">{title}</span>
    <strong className="derby-odds-value">{Number(odds).toFixed(2)}</strong>
  </button>
);
export default BetButton;
