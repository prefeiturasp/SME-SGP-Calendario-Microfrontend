import { readFileSync } from "node:fs";

const arquivos = [
  "src/core/calendarioEscolar.ts",
  "src/services/calendarioEscolarService.ts",
  "src/paginas/calendario-escolar/CalendarioEscolar.tsx",
  "src/paginas/calendario-escolar/DiaPainel.tsx",
  "src/paginas/calendario-escolar/GradeAnual.tsx",
  "src/paginas/calendario-escolar/MesCompleto.tsx",
];

const lcov = readFileSync("coverage/lcov.info", "utf8");
const blocos = lcov.split("end_of_record");
const minimo = 80;
let falhou = false;

const percentual = (coberto, total) => (total === 0 ? 100 : (coberto / total) * 100);

for (const arquivo of arquivos) {
  const bloco = blocos.find((item) => item.includes(`SF:${arquivo}`) || item.includes(`SF:${arquivo.replaceAll("/", "\\")}`));
  if (!bloco) {
    console.error(`Cobertura ausente para ${arquivo}`);
    falhou = true;
    continue;
  }

  const linhas = Number(/LF:(\d+)/.exec(bloco)?.[1] ?? 0);
  const linhasOk = Number(/LH:(\d+)/.exec(bloco)?.[1] ?? 0);
  const funcoes = Number(/FNF:(\d+)/.exec(bloco)?.[1] ?? 0);
  const funcoesOk = Number(/FNH:(\d+)/.exec(bloco)?.[1] ?? 0);
  const ramos = Number(/BRF:(\d+)/.exec(bloco)?.[1] ?? 0);
  const ramosOk = Number(/BRH:(\d+)/.exec(bloco)?.[1] ?? 0);

  const metricas = {
    linhas: percentual(linhasOk, linhas),
    funcoes: percentual(funcoesOk, funcoes),
    ramos: percentual(ramosOk, ramos),
  };

  for (const [nome, valor] of Object.entries(metricas)) {
    if (valor < minimo) {
      console.error(`${arquivo}: ${nome} ${valor.toFixed(2)}% abaixo de ${minimo}%`);
      falhou = true;
    }
  }
}

if (falhou) process.exit(1);
console.log("Cobertura da migração do calendário escolar acima de 80%.");
