import { Cabecalho } from "../../../componentes/ui/Cabecalho";
import { Loader } from "../../../componentes/ui/Loader";
import EventosCadastroBotoesAcao from "./EventosCadastroBotoesAcao";
import { EventosCadastroProvider, useEventosCadastro } from "./EventosCadastroContext";
import EventosCadastroForm from "./EventosCadastroForm";
import "../eventos.css";

const Conteudo = () => {
  const { exibirLoader } = useEventosCadastro();
  return (
    <div className="eventos-calendario">
      <Loader loading={exibirLoader}>
        <Cabecalho pagina="Cadastro de eventos do calendário escolar">
          <EventosCadastroBotoesAcao />
        </Cabecalho>
        <section className="calendario-card">
          <EventosCadastroForm />
        </section>
      </Loader>
    </div>
  );
};

const EventosCadastro = () => (
  <EventosCadastroProvider>
    <Conteudo />
  </EventosCadastroProvider>
);

export default EventosCadastro;
