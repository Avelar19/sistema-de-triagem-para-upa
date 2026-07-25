import { createInterface, type Interface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { loadPatientsFromApi, sendReportToApi } from "./api/patient-api.js";
import { PRIORITIES, PRIORITY_ORDER, isPriority } from "./constants/priorities.js";
import type { CreatePatientInput, Patient, Priority } from "./models/patient.js";
import { classifyRisk, getStatusMessage } from "./services/classification-service.js";
import { PatientService } from "./services/patient-service.js";
import { PriorityHistoryService } from "./services/priority-history-service.js";
import { QueueService } from "./services/queue-service.js";
import { StatisticsService } from "./services/statistics-service.js";
import { askNumber, askOptional, askRequired } from "./utils/input.js";

const MENU = `
========================================
       SISTEMA DE TRIAGEM PARA UPA
========================================
1. Cadastrar paciente
2. Listar pacientes (todos ou por prioridade)
3. Consultar paciente por ID
4. Buscar paciente por CPF
5. Atualizar paciente
6. Classificar paciente
7. Alterar prioridade
8. Exibir fila de atendimento
9. Chamar próximo paciente
10. Finalizar atendimento
11. Cancelar atendimento
12. Consultar histórico de prioridade
13. Exibir estatísticas
14. Carregar pacientes da API simulada
15. Enviar relatório para API simulada
0. Sair`;

export default async function runMenu(): Promise<void> {
  const terminal = createInterface({ input, output });
  const patientService = new PatientService();
  const history = new PriorityHistoryService();
  const queue = new QueueService(patientService, history);
  const statistics = new StatisticsService();
  let running = true;

  while (running) {
    console.log(MENU);
    const option = (await terminal.question("Escolha uma opção: ")).trim();
    try {
      switch (option) {
        case "1": {
          const patient = await registerPatient(terminal, patientService);
          queue.add(patient.id);
          console.log(`Paciente cadastrado com ID ${patient.id}.`);
          break;
        }
        case "2":
          await listPatients(terminal, patientService);
          break;
        case "3": {
          const id = await askRequired(terminal, "ID: ");
          printPatient(patientService.getById(id));
          break;
        }
        case "4": {
          const cpf = await askRequired(terminal, "CPF: ");
          printPatient(patientService.findByCpf(cpf));
          break;
        }
        case "5":
          await updatePatient(terminal, patientService);
          break;
        case "6":
          await classifyPatient(terminal, patientService, queue);
          break;
        case "7":
          await changePriority(terminal, queue);
          break;
        case "8":
          printPatients(queue.list());
          break;
        case "9": {
          const next = queue.startNext();
          console.log(next ? `Chamando ${next.name}.` : "A fila está vazia.");
          break;
        }
        case "10": {
          const id = await askRequired(terminal, "ID do paciente: ");
          console.log(`${queue.finish(id).name} teve o atendimento finalizado.`);
          break;
        }
        case "11": {
          const id = await askRequired(terminal, "ID do paciente: ");
          console.log(`Atendimento de ${queue.cancel(id).name} cancelado.`);
          break;
        }
        case "12": {
          const id = await askRequired(terminal, "ID do paciente: ");
          const changes = history.listByPatient(id);
          console.log(changes.length ? changes : "Nenhuma alteração encontrada.");
          break;
        }
        case "13":
          console.log(statistics.generateReport(patientService.listAll(), queue.list()).text);
          break;
        case "14": {
          const loaded = await loadPatientsFromApi();
          patientService.addMany(loaded);
          loaded.filter((patient) => patient.status === "WAITING").forEach((patient) => {
            queue.add(patient.id);
          });
          console.log(`${loaded.length} pacientes carregados.`);
          break;
        }
        case "15": {
          const report = statistics.generateReport(patientService.listAll(), queue.list());
          const response = await sendReportToApi(report);
          console.log(response.message);
          break;
        }
        case "0":
          running = false;
          console.log("Sistema encerrado.");
          break;
        default:
          console.log("Opção inválida.");
      }
    } catch (error: unknown) {
      console.error(error instanceof Error ? error.message : "Erro inesperado.");
    }
  }
  terminal.close();
}

async function registerPatient(
  terminal: Interface,
  service: PatientService,
): Promise<Patient> {
  const name = await askRequired(terminal, "Nome: ");
  const age = await askNumber(terminal, "Idade: ");
  const cpf = await askRequired(terminal, "CPF: ");
  const phone = await askOptional(terminal, "Telefone (opcional): ");
  const email = await askOptional(terminal, "E-mail (opcional): ");
  const symptoms = (await askRequired(terminal, "Sintomas (separados por vírgula): "))
    .split(",")
    .map((item) => item.trim());
  const suggested = classifyRisk(symptoms, age);
  const selected = (await askOptional(
    terminal,
    `Prioridade [${PRIORITY_ORDER.join("/")}] (sugestão ${suggested}): `,
  ))?.toUpperCase();
  const priority = selected && isPriority(selected) ? selected : suggested;
  const patient: CreatePatientInput = {
    name,
    age,
    cpf,
    symptoms,
    priority,
    ...(phone ? { phone } : {}),
    ...(email ? { email } : {}),
  };
  return service.create(patient);
}

async function listPatients(terminal: Interface, service: PatientService): Promise<void> {
  const filter = await askOptional(
    terminal,
    `Prioridade para filtrar [${PRIORITY_ORDER.join("/")}] (Enter lista todos): `,
  );
  if (filter === undefined) {
    printPatients(service.listPatients());
    return;
  }
  const normalized = filter.toUpperCase();
  if (!isPriority(normalized)) throw new Error("Prioridade inválida.");
  printPatients(service.listPatients(normalized));
}

async function updatePatient(terminal: Interface, service: PatientService): Promise<void> {
  const id = await askRequired(terminal, "ID: ");
  const name = await askOptional(terminal, "Novo nome (Enter mantém): ");
  const phone = await askOptional(terminal, "Novo telefone (Enter mantém): ");
  const email = await askOptional(terminal, "Novo e-mail (Enter mantém): ");
  const symptomsText = await askOptional(terminal, "Novos sintomas, por vírgula (Enter mantém): ");
  const updated = service.update(id, {
    ...(name ? { name } : {}),
    ...(phone ? { phone } : {}),
    ...(email ? { email } : {}),
    ...(symptomsText ? { symptoms: symptomsText.split(",").map((item) => item.trim()) } : {}),
  });
  console.log(`${updated.name} atualizado.`);
}

async function classifyPatient(
  terminal: Interface,
  service: PatientService,
  queue: QueueService,
): Promise<void> {
  const id = await askRequired(terminal, "ID: ");
  const patient = service.getById(id);
  if (!patient) throw new Error("Paciente não encontrado.");
  const priority = classifyRisk(patient.symptoms, patient.age);
  if (priority === patient.priority) {
    console.log(`A prioridade permanece ${PRIORITIES[priority].name}.`);
    return;
  }
  queue.changePriority(id, priority, "Reclassificação automática pelos sintomas");
  console.log(`Nova prioridade: ${PRIORITIES[priority].name}.`);
}

async function changePriority(terminal: Interface, queue: QueueService): Promise<void> {
  const id = await askRequired(terminal, "ID: ");
  const value = (await askRequired(terminal, "Nova prioridade: ")).toUpperCase();
  if (!isPriority(value)) throw new Error("Prioridade inválida.");
  const reason = await askRequired(terminal, "Justificativa: ");
  queue.changePriority(id, value as Priority, reason);
  console.log("Prioridade alterada e histórico registrado.");
}

function printPatients(patients: readonly Patient[]): void {
  if (patients.length === 0) {
    console.log("Nenhum paciente encontrado.");
    return;
  }
  patients.forEach((patient, index) => {
    console.log(
      `${index + 1}. ${patient.name} | ${PRIORITIES[patient.priority].name} | ${getStatusMessage(patient.status)} | ID: ${patient.id}`,
    );
  });
}

function printPatient(patient: Patient | undefined): void {
  if (!patient) {
    console.log("Paciente não encontrado.");
    return;
  }
  const { id, name, age, cpf, symptoms, priority, status } = patient;
  console.log({ id, name, age, cpf, symptoms, priority, status });
}
