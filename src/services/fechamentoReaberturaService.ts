import type { FonteFechamentoReabertura } from "../core/fechamentoReabertura";
import { fechamentoReaberturaMock } from "../mocks/fechamentoReaberturaMock";

// História 160068: substituir apenas este adaptador ao integrar o BFF.
export const fechamentoReaberturaService: FonteFechamentoReabertura =
  fechamentoReaberturaMock;
