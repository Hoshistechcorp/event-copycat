ALTER POLICY "Owners read their payout settings" ON public.payout_profiles USING ((select auth.uid()) = user_id);
ALTER POLICY "Owners create their payout settings" ON public.payout_profiles WITH CHECK ((select auth.uid()) = user_id);
ALTER POLICY "Owners update their payout settings" ON public.payout_profiles USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
ALTER POLICY "Owners delete their payout settings" ON public.payout_profiles USING ((select auth.uid()) = user_id);