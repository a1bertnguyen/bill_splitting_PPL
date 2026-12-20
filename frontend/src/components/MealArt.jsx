import React from "react";
import { Carrot, Cherry, Croissant, Leaf, Pizza, Sandwich, Sparkles } from "lucide-react";

// Drop a transparent pizza.webp or pizza.png into src/assets to replace the placeholder.
const photos = import.meta.glob("../assets/pizza.{webp,png}", { eager: true, import: "default" });
const photo = photos["../assets/pizza.webp"] || photos["../assets/pizza.png"];

export default function MealArt() {
  return (
    <div className="meal-art" aria-hidden="true">
      <div className="food-pattern">
        <Cherry /><Sandwich /><Carrot /><Leaf /><Pizza /><Croissant />
      </div>
      <div className="meal-photo">
        {photo ? <img src={photo} alt="" /> : <span className="pizza-placeholder">🍕</span>}
        <Sparkles className="sparkles" />
      </div>
    </div>
  );
}
