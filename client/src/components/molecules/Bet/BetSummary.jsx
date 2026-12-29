import React from "react";
import { Badge } from "../../ui/badge";
import { Input } from "../../ui/input";

const BetSummary = ({ stake, betsCount, totalMultiplier, onStakeChange }) => (
  <div className="p-2 text-sm font-bold text-slate-100">
    <div className="flex justify-between items-center gap-2 mb-3">
      <label className="text-xs text-slate-400" htmlFor="derby-stake">مبلغ پیش‌بینی</label>
      <Input id="derby-stake" placeholder="مبلغ" type="number" min={0} className="max-w-[120px] bg-slate-950/60 border-slate-700 text-white" onChange={onStakeChange} value={stake} />
      <Badge className="text-sm bg-blue-600 text-white">{betsCount > 0 ? totalMultiplier : "0.00"}</Badge>
    </div>
    <div className="flex items-center justify-between mb-2 text-sm">
      <span className="text-slate-400">برد احتمالی:</span>
      <span>{(stake * totalMultiplier).toFixed(2)} $</span>
    </div>
  </div>
);
export default React.memo(BetSummary);
