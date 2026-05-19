import { ListPublicCompetitionsData, GetCompetitionDetailsData, GetCompetitionDetailsVariables, CreateNewUserData, CreateNewUserVariables, GetMyProfileData } from '../';
import { UseDataConnectQueryResult, useDataConnectQueryOptions, UseDataConnectMutationResult, useDataConnectMutationOptions} from '@tanstack-query-firebase/react/data-connect';
import { UseQueryResult, UseMutationResult} from '@tanstack/react-query';
import { DataConnect } from 'firebase/data-connect';
import { FirebaseError } from 'firebase/app';


export function useListPublicCompetitions(options?: useDataConnectQueryOptions<ListPublicCompetitionsData>): UseDataConnectQueryResult<ListPublicCompetitionsData, undefined>;
export function useListPublicCompetitions(dc: DataConnect, options?: useDataConnectQueryOptions<ListPublicCompetitionsData>): UseDataConnectQueryResult<ListPublicCompetitionsData, undefined>;

export function useGetCompetitionDetails(vars: GetCompetitionDetailsVariables, options?: useDataConnectQueryOptions<GetCompetitionDetailsData>): UseDataConnectQueryResult<GetCompetitionDetailsData, GetCompetitionDetailsVariables>;
export function useGetCompetitionDetails(dc: DataConnect, vars: GetCompetitionDetailsVariables, options?: useDataConnectQueryOptions<GetCompetitionDetailsData>): UseDataConnectQueryResult<GetCompetitionDetailsData, GetCompetitionDetailsVariables>;

export function useCreateNewUser(options?: useDataConnectMutationOptions<CreateNewUserData, FirebaseError, CreateNewUserVariables>): UseDataConnectMutationResult<CreateNewUserData, CreateNewUserVariables>;
export function useCreateNewUser(dc: DataConnect, options?: useDataConnectMutationOptions<CreateNewUserData, FirebaseError, CreateNewUserVariables>): UseDataConnectMutationResult<CreateNewUserData, CreateNewUserVariables>;

export function useGetMyProfile(options?: useDataConnectQueryOptions<GetMyProfileData>): UseDataConnectQueryResult<GetMyProfileData, undefined>;
export function useGetMyProfile(dc: DataConnect, options?: useDataConnectQueryOptions<GetMyProfileData>): UseDataConnectQueryResult<GetMyProfileData, undefined>;
