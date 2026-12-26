import type { Profile } from '~/api/types'

import { fetcher } from '.'

export type ApiJwtResponse = {
  jwt: string
}

export const getProfile = async () => fetcher<Profile>('/v1/me/')

export const getApiJwt = async () => fetcher<ApiJwtResponse>('/v1/me/jwt')
