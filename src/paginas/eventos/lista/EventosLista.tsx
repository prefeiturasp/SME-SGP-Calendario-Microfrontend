import { Cabecalho } from "../../../componentes/ui/Cabecalho";
import { Loader } from "../../../componentes/ui/Loader";
import AlertaCalendarioObrigatorio from "./AlertaCalendarioObrigatorio";
import EventosListaBotoesAcao from "./EventosListaBotoesAcao";
import { EventosListaProvider, useEventosLista } from "./EventosListaContext";
import EventosListaFiltros from "./EventosListaFiltros";
import EventosListaPaginada from "./EventosListaPaginada";
import "../eventos.css";

const Conteudo = () => {
  const { exibirLoader } = useEventosLista();
  return (
    <div className="eventos-calendario">
      <AlertaCalendarioObrigatorio />
      <Loader loading={exibirLoader}>
        <Cabecalho pagina="Eventos do calendário escolar">
          <EventosListaBotoesAcao />
        </Cabecalho>
        <section className="calendario-card">
          <EventosListaFiltros />
          <EventosListaPaginada />
        </section>
      </Loader>
    </div>
  );
};

const EventosLista = () => (
  <EventosListaProvider>
    <Conteudo />
  </EventosListaProvider>
);

export default EventosLista;
