import type { FonteFechamentoReabertura } from "../core/fechamentoReabertura";
import { fechamentoReaberturaMock } from "../mocks/fechamentoReaberturaMock";

export type { ReaberturaDetalhe } from "../core/fechamentoReabertura";

// História 160068: substituir apenas este adaptador ao integrar o BFF.
export const fechamentoReaberturaService: FonteFechamentoReabertura =
  fechamentoReaberturaMock;
