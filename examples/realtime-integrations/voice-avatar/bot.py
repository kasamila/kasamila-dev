"""Pipecat example. Run python bot.py -t webrtc --host 127.0.0.1 --port 7860."""

import os

from pipecat.audio.vad.silero import SileroVADAnalyzer
from pipecat.pipeline.pipeline import Pipeline
from pipecat.pipeline.worker import PipelineWorker
from pipecat.processors.aggregators.llm_context import LLMContext
from pipecat.processors.aggregators.llm_response_universal import (
    LLMContextAggregatorPair,
    LLMUserAggregatorParams,
)
from pipecat.runner.types import RunnerArguments
from pipecat.runner.utils import create_transport
from pipecat.services.openai.llm import OpenAILLMService
from pipecat.services.openai.stt import OpenAISTTService
from pipecat.services.openai.tts import OpenAITTSService
from pipecat.transports.base_transport import TransportParams
from pipecat.workers.runner import WorkerRunner


def daily_params():
    """Load Daily only on a host where daily-python is supported."""
    from pipecat.transports.daily.transport import DailyParams

    return DailyParams(audio_in_enabled=True, audio_out_enabled=True)


async def bot(runner_args: RunnerArguments):
    """Keep normal bot audio enabled. The browser subscribes to tracks().bot.audio."""
    transport = await create_transport(
        runner_args,
        {
            "webrtc": lambda: TransportParams(
                audio_in_enabled=True, audio_out_enabled=True
            ),
            "daily": daily_params,
        },
    )
    key = os.environ["OPENAI_API_KEY"]
    context = LLMContext(
        [
            {
                "role": "system",
                "content": "Respond in one or two spoken sentences in the user's language.",
            }
        ]
    )
    user, assistant = LLMContextAggregatorPair(
        context, user_params=LLMUserAggregatorParams(vad_analyzer=SileroVADAnalyzer())
    )
    worker = PipelineWorker(
        Pipeline(
            [
                transport.input(),
                OpenAISTTService(api_key=key),
                user,
                OpenAILLMService(api_key=key),
                OpenAITTSService(api_key=key),
                transport.output(),
                assistant,
            ]
        )
    )
    runner = WorkerRunner(handle_sigint=runner_args.handle_sigint)
    await runner.add_workers(worker)

    @transport.event_handler("on_client_disconnected")
    async def on_leave(transport, participant):
        await runner.cancel()

    await runner.run()


if __name__ == "__main__":
    import argparse

    from pipecat.runner.run import app, main

    from server import install

    args = argparse.ArgumentParser(add_help=False)
    args.add_argument("-t", "--transport", choices=["daily", "webrtc"])
    args.add_argument("--port", type=int, default=7860)
    flags, _ = args.parse_known_args()
    install(app, "pipecat", flags.port, flags.transport)
    main()
