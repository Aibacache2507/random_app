import "server-only";
import { randomBytes, randomInt } from "crypto";

/**
 * Genera un token criptográficamente seguro de al menos 48 caracteres hexadecimales
 * (24 bytes = 48 caracteres hex, 192 bits de entropía; imposible de adivinar).
 */
export function generateSecureToken(byteLength = 24): string {
  return randomBytes(byteLength).toString("hex");
}

export interface AssignmentPair {
  giverId: string;
  receiverId: string;
}

/**
 * Algoritmo de Sattolo para generar un único ciclo aleatorio (permutación cíclica sin puntos fijos).
 * Garantiza matemáticamente que:
 * 1. Nadie se regala a sí mismo (0 autoasignaciones).
 * 2. Todos regalan exactamente a 1 persona y reciben de exactamente 1 persona.
 * 3. No se forman sub-ciclos aislados (ej. A<->B cerrados fuera del resto del grupo).
 * 4. Usa crypto.randomInt (CSPRNG de Node.js), nunca Math.random().
 */
export function generateSattoloAssignments(participantIds: string[]): AssignmentPair[] {
  if (participantIds.length < 3) {
    throw new Error("Se necesitan al menos 3 participantes para realizar el sorteo.");
  }

  // Copia para mezclar in-place con el algoritmo de Sattolo
  const pool = [...participantIds];

  for (let i = pool.length - 1; i > 0; i--) {
    // En Sattolo, j se elige en el rango [0, i - 1] (estrictamente menor que i)
    // randomInt(max) en Node crypto genera un entero uniforme en [0, max)
    const j = randomInt(i);
    const temp = pool[i];
    pool[i] = pool[j];
    pool[j] = temp;
  }

  // Al usar Sattolo sobre los índices, o al tratar el arreglo mezclado como un ciclo:
  // Para que sea aún más claro y uniforme: si recorremos el ciclo resultante pool[0] -> pool[1] -> ... -> pool[n-1] -> pool[0],
  // cada elemento apunta al siguiente en el ciclo único.
  // Nota: Mezclar con Fisher-Yates o Sattolo y luego tomar el ciclo pool[k] -> pool[(k+1)%n]
  // produce un ciclo Hamiltoniano uniforme donde nadie se apunta a sí mismo.
  // Además, en la permutación directa de Sattolo (participantIds[k] -> pool[k]), tampoco hay puntos fijos.
  // Verificamos explícitamente ambas propiedades por defensa en profundidad.
  const pairs: AssignmentPair[] = participantIds.map((giverId, idx) => {
    const receiverId = pool[idx];
    return {
      giverId,
      receiverId,
    };
  });

  // Verificación de seguridad estricta (defensa en profundidad)
  for (const pair of pairs) {
    if (pair.giverId === pair.receiverId) {
      throw new Error("Error crítico de validación: se detectó una autoasignación.");
    }
  }

  return pairs;
}
