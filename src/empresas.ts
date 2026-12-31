import type { Empresa } from "./tipos.ts";
import { amazon } from "./coletores/amazon.ts";
import { apple } from "./coletores/apple.ts";
import { coletarAshby } from "./coletores/ashby.ts";
import { bankOfAmerica } from "./coletores/bankofamerica.ts";
import { coletarPorBusca, type Fonte } from "./coletores/busca.ts";
import { eightfold } from "./coletores/eightfold.ts";
import { coletarGreenhouse } from "./coletores/greenhouse.ts";
import { oracle } from "./coletores/oracle.ts";
import { paginas } from "./coletores/paginas.ts";
import { workday } from "./coletores/workday.ts";

type Setor = Empresa["setor"];
const TECH: Setor = "Big techs e IA";
const BANCO: Setor = "Bancos";

const porBusca = (id: string, nome: string, setor: Setor, site: string, fonte: () => Fonte): Empresa => ({
  id, nome, setor, site, coletar: (contexto) => coletarPorBusca(fonte(), contexto),
});

export const EMPRESAS: Empresa[] = [
  { id: "anthropic", nome: "Anthropic", setor: TECH, site: "https://www.anthropic.com/careers", completa: true, coletar: () => coletarGreenhouse("anthropic") },
  { id: "openai", nome: "OpenAI", setor: TECH, site: "https://openai.com/careers/search", completa: true, coletar: () => coletarAshby("openai") },
  // O quadro antigo, no Greenhouse, está vazio.
  { id: "nubank", nome: "Nubank", setor: BANCO, site: "https://jobs.ashbyhq.com/nubank", completa: true, coletar: () => coletarAshby("nubank") },

  porBusca("microsoft", "Microsoft", TECH, "https://apply.careers.microsoft.com/careers", () => eightfold("apply.careers.microsoft.com", "microsoft.com", {
    // Este site limita acessos seguidos: menos buscas e bem espaçadas.
    intervalo: 6_000, termos: ["cybersecurity", "security engineer", "threat"],
  })),
  porBusca("meta", "Meta", TECH, "https://www.metacareers.com/jobs", () => paginas({
    origem: "https://www.metacareers.com", padrao: /\/(?:jobs|profile\/job_details)\/(\d+)\/?$/, semTitulo: true,
    mapas: ["https://www.metacareers.com/jobsearch/sitemap.xml"],
  })),
  porBusca("amazon", "Amazon", TECH, "https://www.amazon.jobs/en/", () => amazon),
  porBusca("apple", "Apple", TECH, "https://jobs.apple.com/en-us/search", () => apple),

  porBusca("jpmorganchase", "JPMorganChase", BANCO, "https://www.jpmorganchase.com/careers", () => oracle("jpmc.fa.oraclecloud.com", "CX_1001")),
  porBusca("bankofamerica", "Bank of America", BANCO, "https://careers.bankofamerica.com/", () => bankOfAmerica),
  porBusca("hsbc", "HSBC", BANCO, "https://portal.careers.hsbc.com/careers", () => eightfold("portal.careers.hsbc.com", "hsbc.com")),
  porBusca("wellsfargo", "Wells Fargo", BANCO, "https://www.wellsfargojobs.com/", () =>
    workday("wd1.myworkdaysite.com", "wf", "WellsFargoJobs", "https://wd1.myworkdaysite.com/recruiting/wf/WellsFargoJobs")),
  porBusca("societegenerale", "Société Générale", BANCO, "https://careers.societegenerale.com/en", () => paginas({
    origem: "https://careers.societegenerale.com", padrao: /\/(?:job-offers|offres-d-emploi)\/.*-([0-9A-Z]{8})-[a-z]{2}\/?$/,
    listas: ["https://careers.societegenerale.com/en/Technical/all-job-offers", "https://careers.societegenerale.com/Technical/toutes-les-offres"],
  })),
  porBusca("capitalone", "Capital One", BANCO, "https://www.capitalonecareers.com/", () => workday("capitalone.wd12.myworkdayjobs.com", "capitalone", "Capital_One")),
];
