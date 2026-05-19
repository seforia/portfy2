import { ConnectorConfig, DataConnect, QueryRef, QueryPromise, ExecuteQueryOptions, MutationRef, MutationPromise, DataConnectSettings } from 'firebase/data-connect';

export const connectorConfig: ConnectorConfig;
export const dataConnectSettings: DataConnectSettings;

export type TimestampString = string;
export type UUIDString = string;
export type Int64String = string;
export type DateString = string;




export interface Competition_Key {
  id: UUIDString;
  __typename?: 'Competition_Key';
}

export interface CreateNewUserData {
  user_insert: User_Key;
}

export interface CreateNewUserVariables {
  displayName: string;
  email: string;
}

export interface GetCompetitionDetailsData {
  competition?: {
    id: UUIDString;
    name: string;
    description?: string | null;
    startDate: TimestampString;
    endDate: TimestampString;
    initialVirtualBalance: number;
    createdAt: TimestampString;
  } & Competition_Key;
}

export interface GetCompetitionDetailsVariables {
  competitionId: UUIDString;
}

export interface GetMyProfileData {
  user?: {
    id: UUIDString;
    displayName: string;
    email?: string | null;
    createdAt: TimestampString;
    photoUrl?: string | null;
  } & User_Key;
}

export interface ListPublicCompetitionsData {
  competitions: ({
    id: UUIDString;
    name: string;
    description?: string | null;
    startDate: TimestampString;
    endDate: TimestampString;
    initialVirtualBalance: number;
  } & Competition_Key)[];
}

export interface Portfolio_Key {
  id: UUIDString;
  __typename?: 'Portfolio_Key';
}

export interface StockPriceHistory_Key {
  id: UUIDString;
  __typename?: 'StockPriceHistory_Key';
}

export interface Stock_Key {
  id: UUIDString;
  __typename?: 'Stock_Key';
}

export interface Transaction_Key {
  id: UUIDString;
  __typename?: 'Transaction_Key';
}

export interface User_Key {
  id: UUIDString;
  __typename?: 'User_Key';
}

interface ListPublicCompetitionsRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<ListPublicCompetitionsData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<ListPublicCompetitionsData, undefined>;
  operationName: string;
}
export const listPublicCompetitionsRef: ListPublicCompetitionsRef;

export function listPublicCompetitions(options?: ExecuteQueryOptions): QueryPromise<ListPublicCompetitionsData, undefined>;
export function listPublicCompetitions(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<ListPublicCompetitionsData, undefined>;

interface GetCompetitionDetailsRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetCompetitionDetailsVariables): QueryRef<GetCompetitionDetailsData, GetCompetitionDetailsVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetCompetitionDetailsVariables): QueryRef<GetCompetitionDetailsData, GetCompetitionDetailsVariables>;
  operationName: string;
}
export const getCompetitionDetailsRef: GetCompetitionDetailsRef;

export function getCompetitionDetails(vars: GetCompetitionDetailsVariables, options?: ExecuteQueryOptions): QueryPromise<GetCompetitionDetailsData, GetCompetitionDetailsVariables>;
export function getCompetitionDetails(dc: DataConnect, vars: GetCompetitionDetailsVariables, options?: ExecuteQueryOptions): QueryPromise<GetCompetitionDetailsData, GetCompetitionDetailsVariables>;

interface CreateNewUserRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateNewUserVariables): MutationRef<CreateNewUserData, CreateNewUserVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateNewUserVariables): MutationRef<CreateNewUserData, CreateNewUserVariables>;
  operationName: string;
}
export const createNewUserRef: CreateNewUserRef;

export function createNewUser(vars: CreateNewUserVariables): MutationPromise<CreateNewUserData, CreateNewUserVariables>;
export function createNewUser(dc: DataConnect, vars: CreateNewUserVariables): MutationPromise<CreateNewUserData, CreateNewUserVariables>;

interface GetMyProfileRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyProfileData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<GetMyProfileData, undefined>;
  operationName: string;
}
export const getMyProfileRef: GetMyProfileRef;

export function getMyProfile(options?: ExecuteQueryOptions): QueryPromise<GetMyProfileData, undefined>;
export function getMyProfile(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyProfileData, undefined>;

