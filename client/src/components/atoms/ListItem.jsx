import React from "react";
import ReactCountryFlag from "react-country-flag";
import { Link } from "react-router";

const ListItem = ({ children, country = "EU", to = "#" }) => (
  <div className="group">
    <Link to={to} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-blue-500/10">
      <span className="w-7 h-7 flex-shrink-0 rounded-full border border-blue-300/20 flex items-center justify-center overflow-hidden bg-slate-900">
        <ReactCountryFlag countryCode={country} svg style={{ width:"25px",height:"25px",borderRadius:"50%",objectFit:"cover" }} />
      </span>
      <span className="text-sm text-slate-300 font-medium group-hover:text-white">{children}</span>
    </Link>
  </div>
);
export default React.memo(ListItem);
