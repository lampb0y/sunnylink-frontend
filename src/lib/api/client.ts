import createClient from 'openapi-fetch';
import type { paths as APIv1Paths } from '../../sunnylink/v1/schema_api';
import type { paths as Athenav1Paths } from '../../sunnylink/v1/schema_athena';
import type { paths as APIv0Paths } from '../../sunnylink/v0/schema_api';
import type { paths as Athenav0Paths } from '../../sunnylink/v0/schema_athena';
import { dispatch } from '$lib/sunnyconf/transport';

// openapi-fetch still provides the original frontend response types. These
// placeholder URLs are parsed locally and are never sent over the network.
export const API_BASE_URL = 'https://sunnylink.invalid';
export const ATHENA_BASE_URL = API_BASE_URL;

export const customFetch: typeof fetch = (input, init) => dispatch(new Request(input, init));

export const APIv1Client = createClient<APIv1Paths>({
	baseUrl: API_BASE_URL + '/',
	fetch: customFetch
});

export const Athenav1Client = createClient<Athenav1Paths>({
	baseUrl: ATHENA_BASE_URL + '/',
	fetch: customFetch
});

export const APIv0Client = createClient<APIv0Paths>({
	baseUrl: API_BASE_URL + '/',
	fetch: customFetch
});

export const Athenav0Client = createClient<Athenav0Paths>({
	baseUrl: ATHENA_BASE_URL + '/',
	fetch: customFetch
});
