import { sportsAdapter } from "@/services/api";
import { formatBet } from "@/utils/formatBet";
import React, { createContext, useContext, useEffect, useState } from "react";

const BetsContext = createContext();
const STORAGE_KEY = "selectedBets";

export const BetsProvider = ({ children }) => {
  const [selectedBets, setSelectedBets] = useState(() => {
    // A damaged or blocked browser-storage entry must never prevent the site from opening.
    try {
      const storedBets = window.localStorage.getItem(STORAGE_KEY);
      const parsed = storedBets ? JSON.parse(storedBets) : {};
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (error) {
      console.warn("Could not restore saved predictions; starting with an empty slip.", error);
      return {};
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(selectedBets));
    } catch (err) {
      console.warn("Could not save predictions in browser storage.", err);
    }
  }, [selectedBets]);

  useEffect(() => {
    const validateBets = async () => {
      const matchIds = Object.keys(selectedBets);
      if (matchIds.length === 0) return;
      try {
        const availableMatches = await sportsAdapter.validateBetsAvailability({ matchIds });
        const availableMatchIds = new Set(availableMatches.map(match => match.id.toString()));
        const unavailableMatchIds = matchIds.filter(id => !availableMatchIds.has(id));
        if (unavailableMatchIds.length > 0) {
          setSelectedBets(prev => unavailableMatchIds.reduce((next, id) => {
            const { [id]: _removed, ...rest } = next;
            return rest;
          }, prev));
        }
      } catch (err) {
        // The frontend remains usable when the Django API is offline.
        console.info("Prediction validation is unavailable until the API is connected.", err);
      }
    };
    validateBets();
  }, []);

  const clearBets = () => setSelectedBets({});
  const removeBet = (matchId) => {
    setSelectedBets((prev) => {
      const { [matchId]: _removed, ...rest } = prev;
      return rest;
    });
  };

  const toggleBet = (matchId, betOption, matchDetails) => {
    setSelectedBets((prev) => {
      if (prev[matchId] && prev[matchId].betOptionId === betOption.id) {
        const { [matchId]: _removed, ...rest } = prev;
        return rest;
      }
      return { ...prev, [matchId]: formatBet(betOption, matchDetails) };
    });
  };

  return (
    <BetsContext.Provider value={{ selectedBets, clearBets, toggleBet, removeBet }}>
      {children}
    </BetsContext.Provider>
  );
};

export const useBets = () => useContext(BetsContext);
