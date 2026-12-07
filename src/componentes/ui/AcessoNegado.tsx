import { URL_HOME } from "../../core/constantes";
import { useDestino } from "../../core/endereco";
import { BotaoVoltar } from "./Botao";
import { Cabecalho } from "./Cabecalho";

export const AcessoNegado = () => {
  const navigate = useDestino();

  return (
    <div>
      <Cabecalho pagina="Acesso negado">
        <BotaoVoltar onClick={() => navigate(URL_HOME)} />
      </Cabecalho>
      <section className="calendario-card calendario-acesso-negado">
        <p role="alert">Você não tem acesso a esta funcionalidade!</p>
      </section>
    </div>
  );
};
