import React from "react";
import { AccordionContent, AccordionItem, AccordionTrigger } from "../ui/accordion";

const AccordionPanelItem = ({ children, title }) => (
  <AccordionItem className="border-white/10" value={title}>
    <AccordionTrigger className="px-4 py-3 text-slate-300 hover:bg-blue-500/10 hover:text-white hover:rounded-lg transition-colors">
      <span className="font-semibold">{title}</span>
    </AccordionTrigger>
    <AccordionContent className="px-2">
      <div className="divide-y divide-white/5">{children}</div>
    </AccordionContent>
  </AccordionItem>
);
export default AccordionPanelItem;
