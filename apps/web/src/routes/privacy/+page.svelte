<svelte:head>
	<title>Privacy policy · unshortly</title>
	<meta name="description" content="How the unshortly website and Chrome extension handle short links and your settings." />
</svelte:head>

<article>
	<h1>Privacy policy</h1>
	<p>This policy covers the unshortly website, its link resolver API, and the unshortly Chrome extension.</p>

	<h2>How we resolve links</h2>
	<p>
		When you submit a link on the website, unshortly receives the full URL, including any query parameters.
		The server requests that URL and follows its redirects. It returns the destination and redirect chain
		to your browser. The shortener and each site in the chain receive the server’s request to their own URL.
		On the website, your browser may also load a preview image directly from the site that hosts it.
	</p>
	<p>URLs can contain personal information or one-time tokens. Only submit links you want unshortly to request.</p>

	<h2>What the Chrome extension sends</h2>
	<p>
		From version 0.1.5, automatic resolution is off by default. When you open a supported short link,
		Chrome shows an extension page with the link. You can resolve just that link or turn on automatic resolution.
		For either choice, the extension sends the full short link, including any query parameters, to unshortly.com
		over HTTPS to find the destination. If you choose <strong>Open original link</strong> instead of resolving,
		Chrome opens the shortener directly without sending the link to the unshortly resolver.
	</p>
	<p>
		In <strong>Extension options</strong>, you can turn automatic resolution off and choose whether to see
		the full destination before opening it. The extension stores these preferences locally in your Chrome profile.
		Earlier extension releases
		sent supported short links automatically when installed. Uninstalling the extension stops it from
		processing links.
	</p>

	<h2>Hosting and retention</h2>
	<p>
		The resolver processes links on demand and does not maintain a link history in an application database.
		Cloudflare hosts the site and API and processes incoming requests. Operational and security records may
		include IP addresses, timestamps and request URLs. Links submitted on the website or through the older
		GET API are part of the request URL. The current extension puts the short link in the request body.
		Cloudflare’s privacy policy describes how it processes this data.
		<a href="https://www.cloudflare.com/privacypolicy/">Cloudflare privacy policy</a>
	</p>
	<!-- Before publication, confirm production log categories, exports, recipients and retention. -->

	<h2>Use of data</h2>
	<p>
		We use the links you submit to provide the resolver. We do not sell this data or use it for advertising.
		Our use of data from the Chrome extension complies with the Limited Use requirements of the
		<a href="https://developer.chrome.com/docs/webstore/program-policies/limited-use">Chrome Web Store User Data Policy</a>.
	</p>
	<!-- Before publication, add the confirmed operator and private contact for privacy requests. -->
</article>

<style>
	article {
		max-width: 65ch;
		margin-top: 40px;
	}

	h1 {
		font-size: clamp(2rem, 5vw, 2.6rem);
		line-height: 1.2;
		margin: 0 0 12px;
	}

	h2 {
		font-size: 1.25rem;
		margin: 32px 0 8px;
	}

	p {
		margin: 0 0 12px;
	}
</style>
