import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

/** Quem pode perguntar pelos livros novos: a rotina livros-novos.yml deste repositório, no ramo de produção. */
export const AUDIENCE = "lib-indie-livros-novos";
const ISSUER = "https://token.actions.githubusercontent.com";
const REPOSITORY = "luneciux/lib-indie";
const OWNER_ID = "39069174";
const WORKFLOW = ".github/workflows/livros-novos.yml@refs/heads/claude/project-thread-zs84r3";

const github = createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks`));

/** O GitHub assina um token de poucos minutos para cada execução, então não há senha guardada em lugar nenhum. */
export async function isRoutine(request: Request, keys: JWTVerifyGetKey = github): Promise<boolean> {
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, keys, { issuer: ISSUER, audience: AUDIENCE, algorithms: ["RS256"] });
    return payload.repository_owner_id === OWNER_ID && String(payload.workflow_ref).toLowerCase() === `${REPOSITORY}/${WORKFLOW}`;
  } catch (error) {
    console.warn("Rotina recusada:", error instanceof Error ? error.message : error);
    return false;
  }
}
