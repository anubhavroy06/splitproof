import type { Env } from '../../server/env'
import { handle } from '../../server/app'

export const onRequest = ({ request, env }: { request: Request; env: Env }): Promise<Response> => handle(request, env)
