"use server"
import { cookies } from 'next/headers';

export async function createCookie(id: string, expires: Date) {
    const cookieStore = await cookies();

    cookieStore.set('SessionId', id, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        expires
    });
}
