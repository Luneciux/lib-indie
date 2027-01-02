import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Política de Privacidade | Minha estante" };

export default function Privacidade() {
  return (
    <main className="legal">
      <h1>Política de Privacidade</h1>
      <p>Minha estante é um app pequeno, gratuito e sem anúncios, para organizar livros de casa. Vale desde 31 de dezembro de 2026.</p>

      <h2>O que o app guarda</h2>
      <ul>
        <li>Seu nome e e-mail. Se você entra com o Google, também a foto do perfil e os códigos de acesso que o Google envia no login.</li>
        <li>Se você cria uma senha, só uma versão embaralhada dela, que não dá para ler.</li>
        <li>O endereço IP e o navegador de cada acesso à conta, para manter a sessão segura.</li>
        <li>Os dias em que você abriu o app e a hora do último acesso de cada dia, sem as telas que você viu.</li>
        <li>Seus livros, anotações, listas, histórico de empréstimos, família, amigos e convites.</li>
        <li>O que você quer ler, está lendo ou já leu, suas avaliações, com as perguntas criadas sobre o que você contou, o áudio que você guarda nelas e as resenhas que você publica. Você pode trocar ou apagar tudo isso quando quiser.</li>
        <li>Seus planos de leitura, a página em que você parou, os dias em que você cumpriu o plano e os capítulos da Bíblia que você marcou, com o dia.</li>
        <li>Seus check-ins de leitura: o dia, o livro, os minutos, as páginas, os capítulos e a frase que você escrever, as disputas de que você participa, as suas respostas nos quizzes e as perguntas que você escrever para um quiz. Guarda também as suas metas, com os capítulos do livro, e o tempo por página que você cronometrar, que só você vê. Você pode apagar cada check-in e cada meta, sair de uma disputa, e limpar o histórico de um livro, na página dele, ou o da conta, no Perfil. O histórico de um livro só você vê.</li>
        <li>As respostas do seu perfil de leitor: livros que você ama, escolhas dos duelos de livros, gêneros, assuntos, autores, jeito de ler e, se você marcar, cristianismo, que só serve para abrir a leitura bíblica. Guarda também os livros sugeridos que você marcou com Mais assim ou Não é pra mim. Só você vê as respostas, e o app usa as outras para sugerir livros. Você pode mudar ou limpar quando quiser. Para buscar as sugestões, o Open Library recebe os gêneros e os autores, sem saber de quem são.</li>
        <li>A sua casa e as da família, com o endereço, se você preencher.</li>
        <li>As pessoas que você cadastra para emprestar: nome, se é da família, em qual casa mora e, se você preencher, contato e endereço. Avise a pessoa antes de anotar os dados dela.</li>
      </ul>

      <h2>Dados do Google</h2>
      <p>Do Google, o app pede apenas nome, e-mail e foto do perfil, e usa isso só para criar sua conta e identificar você para sua família e seus amigos. Ele não acessa seus e-mails, arquivos nem contatos.</p>

      <h2>Quem vê o quê</h2>
      <ul>
        <li>Sua família no app vê seus livros, o que você está lendo, suas avaliações e áudios, suas resenhas, as anotações, os empréstimos, as casas e as pessoas que você cadastrou. Se você participa de mais de uma, seus livros e a sua casa aparecem em todas, mas uma não vê as casas, os livros nem os contatos da outra.</li>
        <li>Quem tem conta no app pode achar você pelo nome, pela foto e por parte do e-mail, ou pelo e-mail completo, para convidar ou emprestar um livro.</li>
        <li>Seus planos de leitura e as listas que você cria, só você vê. A lista Quero ler aparece para a sua família e os seus amigos.</li>
        <li>Sua família e seus amigos veem os seus check-ins e, no seu perfil, os seus números de leitura, o seu nível e as suas badges. Quem está em uma disputa com você, mesmo sem ser seu amigo, vê o seu nome, a sua foto, as suas badges e os seus números no período dela. Os capítulos da Bíblia que você marca no dia e as páginas que você anota em um plano entram como check-in. O nome do livro só aparece para quem já podia ver esse livro.</li>
        <li>As badges que você marca como feitas, a sua família e os seus amigos veem no seu perfil. A lembrança que você escreve em cada uma, só você vê. A foto que você põe na imagem para compartilhar não é enviada ao app: a imagem é feita no seu aparelho.</li>
        <li>As perguntas que você escreve para um quiz aparecem, sem o seu nome, para qualquer pessoa do app que leu o mesmo livro.</li>
        <li>Um livro que você marca como escondido, só você vê.</li>
        <li>Cada casa tem uma pessoa responsável. Ela edita a casa, decide quem mora nela, pode tirar você da casa e das famílias em comum, e pode esconder da família um livro de quem mora na casa. Livro escondido assim só aparece para a casa, e o dono dele é avisado na página do livro.</li>
        <li>Cada família tem um dono, que muda o nome, apaga a família e escolhe os admins. O dono e os admins convidam e tiram pessoas. Você pode entrar em uma família sem mostrar os seus livros, e mudar isso quando quiser.</li>
        <li>Sua família vê se você entrou na fila para ler um livro e se pediu um livro de volta. Quem está com o livro vê quem pediu.</li>
        <li>Se você criar um link para recomendar um livro, qualquer pessoa com o link vê o livro com a capa, o seu primeiro nome, a sua foto e a sua avaliação, e o áudio só se você marcar. Ela não vê de quem é o livro, a sua família nem as casas. Você pode desligar o link na página do livro.</li>
        <li>Se você criar um link para compartilhar um plano, qualquer pessoa com o link vê o nome do plano, os livros dele, o que ele tem da Bíblia, o prazo, o seu primeiro nome e a sua foto, e pode copiar o plano. Ela não vê quanto você já leu nem de quem são os livros. Você pode desligar o link no menu do plano.</li>
        <li>No perfil você pode trocar o nome e a foto e escrever uma frase. Quem é da sua família e os seus amigos veem isso, com o que você leu, quer ler e tem, as suas resenhas, o seu nível, a sequência, as badges e os dias do último ano em que você leu, com a leitura bíblica à parte. Só a sua família vê a sua casa ali. A foto fica guardada no app e aparece onde o seu nome aparece. O e-mail do perfil só você vê.</li>
        <li>Seus amigos no app veem o seu nome e a sua foto, os livros que você tem e se estão livres, o que você leu, está lendo e quer ler, as suas resenhas e as suas avaliações com os áudios. O que você leu aparece mesmo quando o livro é de outra pessoa, sem dizer de quem é. Eles não veem com quem os livros estão, casas, endereços nem livros escondidos. Um amigo pode pedir um livro seu, e a sua família vê o nome dele na fila do livro.</li>
        <li>Quem recebe um convite para a sua família e quer juntar as duas vê, antes de aceitar, os nomes das pessoas, as casas com endereço, quantos livros vocês têm e quais aparecem nos dois lados.</li>
        <li>Quem pega um livro pela conta vê o seu nome, o livro e o prazo.</li>
        <li>Se você pedir para entrar na casa ou na família de alguém, essa pessoa, ou quem responde pela casa, vê o seu nome e o seu e-mail.</li>
        <li>Se você usa só como catálogo, sem casa nem família, ninguém vê a sua estante, a não ser os amigos que você aceitar.</li>
        <li>Quem abre um convite seu vê o seu nome e, no convite de família, o nome dela. No convite para morar na sua casa, vê também o nome da casa e, depois de entrar na conta, o de quem você cadastrou nela sem conta. Se você convidar uma conta pela busca, ela também vê o seu e-mail.</li>
        <li>Quem administra o app tem acesso ao banco de dados para fazer manutenção. No painel de uso, essa pessoa vê o seu nome, o seu último acesso, em quantos dias você abriu o app e quantos livros você tem, além dos totais do app.</li>
        <li>A foto que você põe em uma pessoa sem conta fica guardada no app e só aparece para quem já vê essa pessoa: quem é da família dela e, se ela é de fora, a sua família. Trocar ou tirar a foto, ou apagar a pessoa, apaga a foto.</li>
      </ul>
      <p>Seus dados não são vendidos nem usados para publicidade.</p>

      <h2>Serviços usados</h2>
      <ul>
        <li>Vercel hospeda o app e Neon guarda o banco de dados. Os dois podem manter os dados fora do Brasil.</li>
        <li>A foto que você tira da capa de um livro, ou a imagem que você cola, fica guardada no app e aparece para quem vê esse livro. Trocar a capa ou apagar o livro apaga a foto.</li>
        <li>Open Library, Google Livros e BrasilAPI recebem o título, autor ou ISBN buscado, também quando o app procura sozinho a capa de um livro. Para sugerir livros, o Open Library recebe o nome de autores e gêneros da sua estante, sem dizer de quem ela é. As capas do Open Library e da BrasilAPI chegam pelo próprio app, e as do Google são carregadas direto do Google.</li>
        <li>Quando você abre um livro, o app procura a sinopse e o número de páginas no Google Livros, no Open Library e na BrasilAPI, que recebem o título, o autor ou o ISBN sem saber quem perguntou. O ISBN pode ser achado pela capa: a comparação das imagens é feita no próprio app, e a sua foto não é enviada a ninguém. A história do livro e de quem escreveu vem da Wikipédia, pedida direto pelo seu navegador, como quando você abre o site dela.</li>
        <li>Quando você lê a NVI, o app pede o capítulo à YouVersion, sem dizer quem está lendo. A YouVersion e a Biblica, dona do texto, veem quais capítulos o app pediu e quantas vezes. O texto fica cerca de uma hora no servidor do app, para não pedir de novo o mesmo capítulo, e não fica guardado no seu aparelho.</li>
        <li>Uma vez por dia, se entrou livro novo na estante de alguém, uma rotina de quem administra o app, no GitHub, pega o título e o autor dele e pede ao Claude, a inteligência artificial da Anthropic, que pesquise na internet com que parte da Bíblia o livro se relaciona. Isso acontece fora do app, na conta de quem administra, que vê esses títulos. Não vai o nome de ninguém, nem de quem é o livro, e livros escondidos ficam de fora.</li>
        <li>O app em si não envia nada a nenhuma inteligência artificial. Quando ele oferece um pedido pronto para você levar a uma IA, como na foto da estante, no quiz, na avaliação, na resenha e nas capas, quem escolhe a IA e envia o texto, a foto ou o áudio é você, e valem as regras dela. O app só recebe a resposta que você colar.</li>
        <li>Até 31 de dezembro de 2026, o app tinha funções de IA que enviavam ao Groq o que você mandava por elas. Elas foram desligadas. O que elas criaram, como perguntas e textos, continua no app até você apagar.</li>
        <li>O áudio da avaliação fica guardado no app. O áudio que você grava para escrever uma resenha não sai do seu aparelho, a não ser que você o envie para alguém.</li>
      </ul>

      <h2>PDFs</h2>
      <p>O PDF que você adiciona a um livro fica só no seu aparelho, no navegador. Ele não é enviado para o app.</p>

      <h2>Uso sem internet</h2>
      <p>No app instalado, uma cópia das suas telas, com os seus livros, planos e empréstimos, fica guardada no seu aparelho para abrir sem internet e sem pedir a senha. Quem usa o aparelho desbloqueado pode ver essas telas. Sair da conta apaga as cópias. Os PDFs continuam no aparelho.</p>

      <h2>Cookies</h2>
      <p>O app usa apenas os cookies necessários para o login.</p>

      <h2>Apagar seus dados</h2>
      <p>Você pode apagar cada livro, com o histórico, as avaliações e as resenhas dele, cada lista e cada pessoa cadastrada dentro do app. O nome de quem pegou um livro continua no histórico até o livro ser apagado. Para ver, corrigir ou apagar sua conta inteira, escreva para o e-mail de suporte que aparece na tela de login do Google, ao tocar no nome do app, ou fale com quem convidou você. Os dados ficam guardados até você apagar ou pedir.</p>

      <p>
        <Link href="/termos">Termos de Serviço</Link> · <Link href="/entrar">Voltar para o app</Link>
      </p>
    </main>
  );
}
