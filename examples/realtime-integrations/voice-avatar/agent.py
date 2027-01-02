"""LiveKit Cloud Inference example. Run python agent.py dev."""

from pathlib import Path

from dotenv import load_dotenv
from livekit.agents import Agent, AgentServer, AgentSession, JobContext, cli, inference
from livekit.plugins import kasamila

load_dotenv(Path(__file__).with_name(".env"))
server = AgentServer()


@server.rtc_session(agent_name="kasamila-avatar")
async def start_agent(ctx: JobContext):
    """Publish a normal agent audio track, marked for the browser."""
    await ctx.connect()
    session = AgentSession(
        stt=inference.STT(model="deepgram/nova-3"),
        llm=inference.LLM(model="openai/gpt-6-luna", reasoning="none"),
        tts=inference.TTS(model="cartesia/sonic-3"),
    )
    avatar = kasamila.AvatarSession()
    await avatar.start(session, room=ctx.room)
    await session.start(
        room=ctx.room,
        agent=Agent(
            instructions="Use brief, natural spoken responses in the caller's language."
        ),
    )
    # Let the visitor speak first, after the browser has attached the track.


if __name__ == "__main__":
    cli.run_app(server)
